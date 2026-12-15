import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { stripe } from "@/lib/stripe"
import { canUserPurchaseProduct } from "@/lib/certifications"
import { PORTUGAL_COUNTRY_NAME, validatePortugalShippingForCheckout } from "@/lib/checkout/portugal-shipping"
import { clampCartItemsToStock, validateCartStock } from "@/lib/stock"
import {
  cartWithTrainingInclude,
  getCartSubtotal,
  isCartEmpty,
} from "@/lib/cart-training"
import { saveCheckoutDetailsToUser } from "@/lib/checkout/save-checkout-profile"
import { resolvePaymentFee } from "@/lib/checkout/payment-fees"
import { calculateCouponDiscount } from "@/lib/coupons/apply-coupon"
import { resolveEffectiveUnitPrice } from "@/lib/pricing/effective-price"

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    const body = await req.json()

    let actorUserId = session?.user?.id as string | undefined
    let clearGuestCookie = false
    const { clearGuestCartCookieHeader } = await import("@/lib/guest-checkout")

    if (!actorUserId) {
      const { resolveGuestCheckoutActor } = await import("@/lib/guest-checkout")
      const guest = await resolveGuestCheckoutActor(body)
      if (!guest.ok) {
        return NextResponse.json(
          { error: guest.error, code: guest.code },
          { status: guest.status }
        )
      }
      actorUserId = guest.userId
      clearGuestCookie = true
    }

    const respond = (data: unknown, init?: number | ResponseInit) => {
      const res =
        typeof init === "number"
          ? NextResponse.json(data, { status: init })
          : NextResponse.json(data, init)
      if (clearGuestCookie) {
        res.headers.append("Set-Cookie", clearGuestCartCookieHeader())
      }
      return res
    }

    const {
      shippingAddress,
      postalCode,
      couponCode,
      paymentMode,
      shippingStructured,
      billingNif,
      billingAddress,
      billingPostalCode,
    } = body
    const useKlarna = paymentMode === "klarna"

    // Validate input
    if (couponCode !== undefined && couponCode !== null && (typeof couponCode !== "string" || couponCode.trim().length === 0)) {
      return NextResponse.json(
        { error: "Coupon code must be a valid string if provided" },
        { status: 400 }
      )
    }

    if (shippingAddress !== undefined && shippingAddress !== null && typeof shippingAddress !== "string") {
      return NextResponse.json(
        { error: "Shipping address must be a valid string if provided" },
        { status: 400 }
      )
    }

    if (useKlarna) {
      const s = shippingStructured
      if (
        !s ||
        typeof s !== "object" ||
        typeof s.firstName !== "string" ||
        typeof s.lastName !== "string" ||
        typeof s.addressLine1 !== "string" ||
        typeof s.city !== "string" ||
        typeof s.postalCode !== "string"
      ) {
        return NextResponse.json(
          { error: "Klarna requires a complete shipping address (shippingStructured)" },
          { status: 400 }
        )
      }
    }

    // Get user info to check if email is banned
    const user = await db.user.findUnique({
      where: { id: actorUserId },
      select: { email: true },
    })

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Check if user's email is banned
    const normalizedEmail = user.email.trim().toLowerCase()
    const bannedEmail = await db.bannedEmail.findUnique({
      where: { email: normalizedEmail },
    })

    if (bannedEmail) {
      return NextResponse.json(
        { error: "Your account is banned. You cannot place orders. Please contact support if you believe this is an error." },
        { status: 403 }
      )
    }

    // Get user's cart
    const cart = await db.cart.findUnique({
      where: { userId: actorUserId },
      include: cartWithTrainingInclude,
    })

    if (!cart || isCartEmpty(cart)) {
      return NextResponse.json(
        { error: "Cart is empty" },
        { status: 400 }
      )
    }

    if (cart.items.length > 0) {
      await clampCartItemsToStock(actorUserId)
      const stockError = await validateCartStock(actorUserId)
      if (stockError) {
        return NextResponse.json(
          {
            error: stockError.code,
            available: stockError.available,
            productId: stockError.productId,
          },
          { status: 409 }
        )
      }

      for (const item of cart.items) {
        const accessCheck = await canUserPurchaseProduct(actorUserId, item.productId)
        if (!accessCheck.canPurchase) {
          return NextResponse.json(
            {
              error: accessCheck.error || `You do not have permission to purchase ${item.product.name}. Please remove it from your cart.`,
              productId: item.productId,
              productName: item.product.name,
            },
            { status: 403 }
          )
        }
      }
    }

    const subtotal = getCartSubtotal(cart)

    // Validate and apply coupon if provided (partial: only eligible lines/qty)
    let discountAmount = 0
    let appliedCouponCode: string | null = null
    let couponGrantsFreeShipping = false
    let couponForcesPaidShipping = false

    if (couponCode && typeof couponCode === "string" && couponCode.trim()) {
      const coupon = await db.coupon.findUnique({
        where: { code: couponCode.toUpperCase().trim() },
      })

      if (coupon && coupon.isActive) {
        const now = new Date()
        const isValidDate =
          (!coupon.validFrom || now >= coupon.validFrom) &&
          (!coupon.validUntil || now <= coupon.validUntil)
        const isWithinUsageLimit =
          !coupon.usageLimit || coupon.usedCount < coupon.usageLimit

        if (isValidDate && isWithinUsageLimit) {
          const discountResult = calculateCouponDiscount({
            coupon,
            items: cart.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: resolveEffectiveUnitPrice(
                item.product.price,
                item.product.salePrice
              ),
              categoryId: item.product.categoryId,
              showcasingSections: item.product.showcasingSections || [],
            })),
            cartSubtotal: subtotal,
            deliveryEstimate: 10,
          })
          if (discountResult.ok) {
            discountAmount = discountResult.discountAmount
            appliedCouponCode = coupon.code
            couponGrantsFreeShipping = Boolean(coupon.freeShipping)
            couponForcesPaidShipping =
              !couponGrantsFreeShipping && Boolean(coupon.forcePaidShipping)
          }
        }
      }
    }

    // Calculate subtotal after discount
    const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount)

    const structuredCountry =
      shippingStructured &&
      typeof shippingStructured === "object" &&
      typeof (shippingStructured as { country?: unknown }).country === "string"
        ? (shippingStructured as { country: string }).country
        : PORTUGAL_COUNTRY_NAME

    const portugalShipping = await validatePortugalShippingForCheckout({
      postalCode: typeof postalCode === "string" ? postalCode : null,
      country: structuredCountry,
      subtotalAfterDiscount,
      ignoreFreeShippingThreshold: couponForcesPaidShipping,
    })
    if (!portugalShipping.ok) {
      return NextResponse.json(
        { error: portugalShipping.error, code: portugalShipping.code },
        { status: 400 }
      )
    }
    const shippingResult = portugalShipping.shipping
    const shippingAmount = couponGrantsFreeShipping
      ? 0
      : shippingResult.shippingAmount
    const isFreeShipping =
      couponGrantsFreeShipping || Boolean(shippingResult.isFreeShipping)

    // Prices already include 23% IVA, so no extra tax is added at checkout.
    const taxAmount = 0
    const taxRate = 23.0
    const taxRegion = "IVA 23% included"

    // Calculate final total (tax already included in product prices) + shipping + payment fee
    const shopPaymentMethodMeta = useKlarna ? "STRIPE_KLARNA" : "STRIPE_CARD"
    const baseBeforeFee = subtotalAfterDiscount + taxAmount + shippingAmount
    const paymentFeeAmount = await resolvePaymentFee(shopPaymentMethodMeta, baseBeforeFee)
    const total = baseBeforeFee + paymentFeeAmount

    await saveCheckoutDetailsToUser(actorUserId, {
      structured:
        shippingStructured && typeof shippingStructured === "object"
          ? shippingStructured
          : null,
      shippingAddressRaw: typeof shippingAddress === "string" ? shippingAddress : null,
      billingNif: typeof billingNif === "string" ? billingNif : undefined,
      billingAddress: typeof billingAddress === "string" ? billingAddress : undefined,
      billingPostalCode:
        typeof billingPostalCode === "string" ? billingPostalCode : undefined,
    })

    const intentCreateParams: Parameters<typeof stripe.paymentIntents.create>[0] = {
      amount: Math.round(total * 100),
      currency: "eur",
      payment_method_types: useKlarna ? ["klarna"] : ["card"],
      metadata: {
        userId: actorUserId,
        cartId: cart.id,
        shippingAddress: shippingAddress || "",
        postalCode: portugalShipping.postalCode,
        couponCode: appliedCouponCode || "",
        discountAmount: discountAmount.toFixed(2),
        shippingAmount: shippingAmount.toFixed(2),
        shippingZone: shippingResult.shippingZone,
        isFreeShipping: isFreeShipping ? "true" : "false",
        couponFreeShipping: couponGrantsFreeShipping ? "true" : "false",
        couponForcePaidShipping: couponForcesPaidShipping ? "true" : "false",
        taxAmount: taxAmount.toFixed(2),
        taxRate: taxRate.toFixed(2),
        taxRegion: taxRegion,
        paymentFeeAmount: paymentFeeAmount.toFixed(2),
        shopPaymentMethod: shopPaymentMethodMeta,
      },
    }

    if (useKlarna && shippingStructured && typeof shippingStructured === "object") {
      const s = shippingStructured as Record<string, string>
      const countryRaw = (s.country || "Portugal").toLowerCase()
      const country =
        countryRaw.includes("portugal") || countryRaw === "pt" ? "PT" : "PT"
      intentCreateParams.shipping = {
        name: `${s.firstName} ${s.lastName}`.trim(),
        address: {
          line1: s.addressLine1,
          line2: s.addressLine2 || undefined,
          city: s.city,
          state: s.district || undefined,
          postal_code: (s.postalCode || "").replace(/\s+/g, ""),
          country,
        },
      }
    }

    const paymentIntent = await stripe.paymentIntents.create(intentCreateParams)

    return respond({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    })
  } catch (error) {
    console.error("Failed to create payment intent:", error)
    const stripeMessage =
      error && typeof error === "object" && "message" in error
        ? String((error as { message?: string }).message || "")
        : ""
    const isAuthError =
      stripeMessage.toLowerCase().includes("invalid api key") ||
      (error && typeof error === "object" && "type" in error && (error as { type?: string }).type === "StripeAuthenticationError")

    return NextResponse.json(
      {
        error: isAuthError
          ? "Stripe is not configured. Check STRIPE_SECRET_KEY."
          : stripeMessage || "Failed to create payment intent",
      },
      { status: 500 }
    )
  }
}

