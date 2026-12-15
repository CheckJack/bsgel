import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { canUserPurchaseProduct } from "@/lib/certifications"
import { formatPrice } from "@/lib/utils"
import { getReferralByUserId, activateReferral } from "@/lib/affiliate"
import { calculatePoints, awardPoints } from "@/lib/points"
import {
  formatPortugalPostalCode,
  validatePortugalShippingForCheckout,
} from "@/lib/checkout/portugal-shipping"
import { ManualPaymentReviewStatus, Prisma, ShopPaymentMethod } from "@prisma/client"
import { clampCartItemsToStock, reserveOrderStock, validateCartStock } from "@/lib/stock"
import {
  cartWithTrainingInclude,
  clearUserCart,
  confirmTrainingBookings,
  getCartSubtotal,
  isCartEmpty,
} from "@/lib/cart-training"
import { maybeSendOrderConfirmation, maybeSendAwaitingPaymentEmail, maybeSendAdminNewOrderEmail } from "@/lib/email/order-confirmation"
import { saveCheckoutDetailsToUser } from "@/lib/checkout/save-checkout-profile"
import { resolveEffectiveUnitPrice } from "@/lib/pricing/effective-price"
import {
  resolvePaymentFee,
  shopMethodToFeeMethod,
  type PaymentFeeMethod,
} from "@/lib/checkout/payment-fees"
import { calculateCouponDiscount } from "@/lib/coupons/apply-coupon"

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const userId = searchParams.get("userId")
    const status = searchParams.get("status")
    const search = searchParams.get("search")
    const sortBy = searchParams.get("sortBy") || "date"
    const sortOrder = searchParams.get("sortOrder") || "desc"
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")
    const skip = (page - 1) * limit

    const isAdmin = session.user.role === "ADMIN"

    // Build where clause
    const where: any = isAdmin && !userId ? {} : { userId: session.user.id }

    if (isAdmin && userId) {
      where.userId = userId
    }

    // Filter by status
    if (status && status !== "all") {
      where.status = status
    }

    // Search by order ID or product name
    if (search) {
      where.OR = [
        { id: { contains: search, mode: "insensitive" } },
        {
          items: {
            some: {
              product: {
                name: { contains: search, mode: "insensitive" },
              },
            },
          },
        },
      ]
    }

    // Build orderBy clause
    let orderBy: any = { createdAt: sortOrder === "asc" ? "asc" : "desc" }
    if (sortBy === "total") {
      orderBy = { total: sortOrder === "asc" ? "asc" : "desc" }
    } else if (sortBy === "status") {
      orderBy = { status: sortOrder === "asc" ? "asc" : "desc" }
    }

    // Use select to avoid schema mismatch with missing fields
    const [orders, total] = await Promise.all([
      db.order.findMany({
        where,
        select: {
          id: true,
          userId: true,
          status: true,
          total: true,
          shippingAmount: true,
          taxAmount: true,
          createdAt: true,
          updatedAt: true,
          shopPaymentMethod: true,
          manualPaymentStatus: true,
          paymentIntentId: true,
          items: {
            select: {
              id: true,
              quantity: true,
              price: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  image: true,
                  price: true,
                },
              },
            },
          },
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      db.order.count({ where }),
    ])

    return NextResponse.json({
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("Failed to fetch orders:", error)
    return NextResponse.json(
      { error: "Failed to fetch orders" },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    const body = await req.json()

    let actorUserId = session?.user?.id as string | undefined
    let clearGuestCookie = false
    const { clearGuestCartCookieHeader } = await import("@/lib/guest-checkout")

    if (!actorUserId) {
      const { resolveGuestCheckoutActor } = await import(
        "@/lib/guest-checkout"
      )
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
      postalCode: postalCodeFromBody,
      paymentIntentId,
      couponCode,
      billingNif,
      billingAddress,
      billingPostalCode,
      shopPaymentMethod: shopPaymentMethodRaw,
      shippingStructured,
    } = body

    const offlineMethod =
      shopPaymentMethodRaw === "MBWAY" || shopPaymentMethodRaw === "BANK_TRANSFER"
    if (offlineMethod && paymentIntentId) {
      return NextResponse.json(
        { error: "Invalid payment combination for offline method" },
        { status: 400 }
      )
    }

    if (typeof paymentIntentId === "string" && paymentIntentId.trim()) {
      const existing = await db.order.findFirst({
        where: { paymentIntentId: paymentIntentId.trim(), userId: actorUserId },
        include: {
          items: { include: { product: true } },
          trainingItems: { include: { program: true, session: true } },
        },
      })
      if (existing) {
        return respond(existing)
      }
    }

    // Get user info to check if email is banned
    const user = await db.user.findUnique({
      where: { id: actorUserId },
      select: { email: true, name: true },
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
      if (typeof paymentIntentId === "string" && paymentIntentId.trim()) {
        const existing = await db.order.findFirst({
          where: { paymentIntentId: paymentIntentId.trim(), userId: actorUserId },
          include: {
            items: { include: { product: true } },
            trainingItems: { include: { program: true, session: true } },
          },
        })
        if (existing) {
          return NextResponse.json(existing)
        }
      }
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
            message:
              stockError.code === "OUT_OF_STOCK"
                ? "A product in your cart is out of stock"
                : "Not enough stock for a product in your cart",
            available: stockError.available,
            productId: stockError.productId,
          },
          { status: 409 }
        )
      }
    }

    const cartAfterClamp = await db.cart.findUnique({
      where: { userId: actorUserId },
      include: cartWithTrainingInclude,
    })
    if (!cartAfterClamp || isCartEmpty(cartAfterClamp)) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 })
    }

    for (const item of cartAfterClamp.items) {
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

    const subtotal = getCartSubtotal(cartAfterClamp)

    // Discount from Stripe metadata when present; otherwise server-calc when coupon given (offline).
    // No coupon → discount stays 0 (normal checkout unchanged).
    let discountAmount = 0
    const couponFromBody =
      typeof couponCode === "string" && couponCode.trim() ? couponCode.trim() : null
    let appliedCouponCode: string | null = couponFromBody
    let couponGrantsFreeShipping = false
    let couponForcesPaidShipping = false
    let taxAmount = 0
    let shippingAmount = 0
    let paymentFeeAmount = 0
    let taxRate: number | null = null
    let taxRegion: string | null = null
    let postalCode: string | null = null

    if (paymentIntentId) {
      try {
        const { stripe } = await import("@/lib/stripe")
        const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)
        const discountFromMetadata = paymentIntent.metadata.discountAmount
        if (discountFromMetadata) {
          discountAmount = parseFloat(discountFromMetadata)
        }
        if (paymentIntent.metadata.couponCode) {
          appliedCouponCode = paymentIntent.metadata.couponCode
        }
        if (paymentIntent.metadata.couponFreeShipping === "true") {
          couponGrantsFreeShipping = true
        }
        if (paymentIntent.metadata.couponForcePaidShipping === "true") {
          couponForcesPaidShipping = true
        }
        if (paymentIntent.metadata.taxAmount) {
          taxAmount = parseFloat(paymentIntent.metadata.taxAmount)
        }
        if (paymentIntent.metadata.taxRate) {
          taxRate = parseFloat(paymentIntent.metadata.taxRate)
        }
        if (paymentIntent.metadata.taxRegion) {
          taxRegion = paymentIntent.metadata.taxRegion
        }
        if (paymentIntent.metadata.postalCode) {
          postalCode = paymentIntent.metadata.postalCode
        }
        if (paymentIntent.metadata.shippingAmount) {
          shippingAmount = parseFloat(paymentIntent.metadata.shippingAmount)
        }
        if (paymentIntent.metadata.paymentFeeAmount) {
          paymentFeeAmount = parseFloat(paymentIntent.metadata.paymentFeeAmount)
        }
      } catch (error) {
        console.error("Failed to retrieve payment intent:", error)
      }
    } else if (couponFromBody) {
      const coupon = await db.coupon.findUnique({
        where: { code: couponFromBody.toUpperCase().trim() },
      })
      if (coupon?.isActive) {
        const now = new Date()
        const isValidDate =
          (!coupon.validFrom || now >= coupon.validFrom) &&
          (!coupon.validUntil || now <= coupon.validUntil)
        const isWithinUsageLimit =
          !coupon.usageLimit || coupon.usedCount < coupon.usageLimit
        if (isValidDate && isWithinUsageLimit) {
          const discountResult = calculateCouponDiscount({
            coupon,
            items: cartAfterClamp.items.map((item) => ({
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
          } else {
            appliedCouponCode = null
            discountAmount = 0
          }
        } else {
          appliedCouponCode = null
        }
      } else {
        appliedCouponCode = null
      }
    }

    // Safety: if coupon code known but shipping flags not yet set, re-check DB.
    if (appliedCouponCode && (!couponGrantsFreeShipping || !couponForcesPaidShipping)) {
      const couponRow = await db.coupon.findUnique({
        where: { code: String(appliedCouponCode).toUpperCase().trim() },
        select: { freeShipping: true, forcePaidShipping: true },
      })
      if (couponRow?.freeShipping) {
        couponGrantsFreeShipping = true
        couponForcesPaidShipping = false
      } else if (couponRow?.forcePaidShipping) {
        couponForcesPaidShipping = true
      }
    }

    // Calculate subtotal after discount
    const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount)

    // Resolve postal code: body (checkout always sends it) → structured → any address line.
    // Do not rely on a fixed line index — addressLine2 / floor (e.g. "RC") shifts the CP.
    if (!postalCode && typeof postalCodeFromBody === "string" && postalCodeFromBody.trim()) {
      postalCode = postalCodeFromBody.trim()
    }
    if (
      !postalCode &&
      shippingStructured &&
      typeof shippingStructured === "object" &&
      typeof (shippingStructured as { postalCode?: unknown }).postalCode === "string"
    ) {
      const structuredPostal = (shippingStructured as { postalCode: string }).postalCode.trim()
      if (structuredPostal) postalCode = structuredPostal
    }
    if (!postalCode && typeof shippingAddress === "string" && shippingAddress.trim()) {
      const match =
        shippingAddress.match(/\b\d{4}-\d{3}\b/) || shippingAddress.match(/\b\d{7}\b/)
      if (match) postalCode = match[0]
    }

    const structuredCountry =
      shippingStructured &&
      typeof shippingStructured === "object" &&
      typeof (shippingStructured as { country?: unknown }).country === "string"
        ? (shippingStructured as { country: string }).country
        : "Portugal"

    const portugalShipping = await validatePortugalShippingForCheckout({
      postalCode,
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
    postalCode = portugalShipping.postalCode

    // Prices already include IVA 23%, so tax is informational only.
    taxAmount = 0
    taxRate = 23.0
    taxRegion = "IVA 23% included"

    // Prefer server-validated Portugal zone shipping (never trust €0 unknown zone),
    // then apply coupon free-shipping if granted.
    if (shippingAmount === 0 || !paymentIntentId || couponForcesPaidShipping) {
      shippingAmount = portugalShipping.shipping.shippingAmount
    }
    if (couponGrantsFreeShipping) {
      shippingAmount = 0
    }

    let shopPaymentMethod: ShopPaymentMethod | null = null
    let manualPaymentStatus: ManualPaymentReviewStatus | null = null
    if (offlineMethod) {
      shopPaymentMethod =
        shopPaymentMethodRaw === "MBWAY" ? ShopPaymentMethod.MBWAY : ShopPaymentMethod.BANK_TRANSFER
      manualPaymentStatus = ManualPaymentReviewStatus.PENDING
    } else if (paymentIntentId) {
      shopPaymentMethod =
        shopPaymentMethodRaw === "STRIPE_KLARNA"
          ? ShopPaymentMethod.STRIPE_KLARNA
          : ShopPaymentMethod.STRIPE_CARD
    }

    // Recalculate payment fee server-side (never trust client)
    const feeMethod: PaymentFeeMethod | null =
      shopMethodToFeeMethod(shopPaymentMethod) ||
      (offlineMethod
        ? shopPaymentMethodRaw === "MBWAY"
          ? "MBWAY"
          : "BANK_TRANSFER"
        : paymentIntentId
          ? shopPaymentMethodRaw === "STRIPE_KLARNA"
            ? "STRIPE_KLARNA"
            : "STRIPE_CARD"
          : null)

    const baseBeforeFee = subtotalAfterDiscount + taxAmount + shippingAmount
    if (feeMethod) {
      paymentFeeAmount = await resolvePaymentFee(feeMethod, baseBeforeFee)
    } else {
      paymentFeeAmount = 0
    }

    // Calculate total (tax already included) + shipping + payment fee
    const total = baseBeforeFee + paymentFeeAmount

    // Check for affiliate referral
    const referral = await getReferralByUserId(actorUserId)
    let affiliateReferralId: string | null = null

    if (referral) {
      affiliateReferralId = referral.id
    }

    // Increment coupon usage when payment is already settled (Stripe) or immediate;
    // MBWay / bank transfer defer until admin confirms.
    if (appliedCouponCode && !offlineMethod) {
      try {
        await db.coupon.updateMany({
          where: { code: appliedCouponCode },
          data: { usedCount: { increment: 1 } },
        })

        await db.pointsRedemption.updateMany({
          where: { couponCode: appliedCouponCode.toUpperCase().trim() },
          data: { status: "USED" },
        })
      } catch (error) {
        console.error("Failed to update coupon usage count:", error)
      }
    }

    const billingNifNorm =
      typeof billingNif === "string" && billingNif.trim() ? billingNif.trim() : null
    const billingAddressNorm =
      typeof billingAddress === "string" && billingAddress.trim()
        ? billingAddress.trim()
        : null
    const billingPostalCodeNorm =
      typeof billingPostalCode === "string" && billingPostalCode.trim()
        ? formatPortugalPostalCode(billingPostalCode) || billingPostalCode.trim()
        : null

    // Create order
    const orderStatus = offlineMethod ? "PENDING" : paymentIntentId ? "PROCESSING" : "PENDING"

    let order
    try {
      order = await db.order.create({
      data: {
        userId: actorUserId,
        total,
        status: orderStatus,
        shippingAddress: shippingAddress || null,
        billingNif: billingNifNorm,
        billingAddress: billingAddressNorm,
        billingPostalCode: billingPostalCodeNorm,
        paymentIntentId: paymentIntentId || null,
        shopPaymentMethod,
        manualPaymentStatus,
        appliedCouponCode: appliedCouponCode,
        discountAmount: discountAmount > 0 ? discountAmount : null,
        affiliateReferralId,
        taxRate: taxRate,
        taxAmount: taxAmount,
        shippingAmount,
        paymentFeeAmount,
        taxRegion: taxRegion,
        items: {
          create: cartAfterClamp.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            price: resolveEffectiveUnitPrice(item.product.price, item.product.salePrice),
          })),
        },
        trainingItems: {
          create: cartAfterClamp.trainingItems.map((item) => ({
            sessionId: item.sessionId,
            programId: item.session.programId,
            bookingId: item.bookingId,
            price: item.session.program.price,
            quantity: 1,
          })),
        },
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        trainingItems: {
          include: {
            program: true,
            session: true,
          },
        },
      },
    })
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        typeof paymentIntentId === "string" &&
        paymentIntentId.trim()
      ) {
        const existing = await db.order.findFirst({
          where: { paymentIntentId: paymentIntentId.trim(), userId: actorUserId },
          include: {
            items: { include: { product: true } },
            trainingItems: { include: { program: true, session: true } },
          },
        })
        if (existing) {
          return NextResponse.json(existing)
        }
      }
      throw error
    }

    await saveCheckoutDetailsToUser(actorUserId, {
      structured:
        shippingStructured && typeof shippingStructured === "object"
          ? shippingStructured
          : null,
      shippingAddressRaw: typeof shippingAddress === "string" ? shippingAddress : null,
      billingNif: billingNifNorm,
      billingAddress: billingAddressNorm,
      billingPostalCode: billingPostalCodeNorm,
    })

    // Admin to-do automation (non-fatal; never affects checkout)
    void import("@/lib/admin-todos").then(({ maybeCreateAutoTodo }) =>
      maybeCreateAutoTodo({
        event: "NEW_ORDER",
        sourceId: order.id,
        vars: { id: order.id.slice(-8).toUpperCase() },
      })
    )

    // CRM commercial sync (non-fatal; never affects checkout)
    void import("@/lib/crm/person").then(({ syncCrmPersonAfterOrder }) =>
      syncCrmPersonAfterOrder(actorUserId, order.id)
    )

    // Stock: reserve for all paid/offline orders (restore on cancel/expiry for unpaid).
    // Trainings: confirm only when payment is immediate (Stripe). Offline stays PENDING until admin confirms.
    if (cartAfterClamp.items.length > 0) {
      await reserveOrderStock(
        order.id,
        cartAfterClamp.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        }))
      )
    }

    if (!offlineMethod) {
      await confirmTrainingBookings(cartAfterClamp.trainingItems)
    }

    // Handle affiliate referral points (if not using webhook)
    // Note: This is a fallback - webhook handles Stripe orders, but this ensures it works for non-Stripe orders
    if (referral && !paymentIntentId && !offlineMethod) {
      // Only process if order wasn't created via Stripe (webhook handles Stripe orders)
      try {
        const currentReferral = await db.affiliateReferral.findUnique({
          where: { id: referral.id },
        })

        if (currentReferral && currentReferral.status === "PENDING") {
          // Activate referral and link first order
          await activateReferral(referral.id, order.id)
          
          // Award points for first order
          const firstOrderPoints = await calculatePoints("REFERRAL_FIRST_ORDER", Number(total))
          if (firstOrderPoints > 0) {
            const affiliate = await db.affiliate.findUnique({ 
              where: { id: referral.affiliateId } 
            })
            if (affiliate) {
              await awardPoints(
                affiliate.userId,
                firstOrderPoints,
                "AFFILIATE_PURCHASE",
                order.id,
                `Referral first order: ${total}€`
              )
            }
          }
        } else if (currentReferral && currentReferral.status === "ACTIVE") {
          // Repeat order - award points for repeat order
          const repeatOrderPoints = await calculatePoints("REFERRAL_REPEAT_ORDER", Number(total))
          if (repeatOrderPoints > 0) {
            const affiliate = await db.affiliate.findUnique({ 
              where: { id: referral.affiliateId } 
            })
            if (affiliate) {
              await awardPoints(
                affiliate.userId,
                repeatOrderPoints,
                "AFFILIATE_PURCHASE",
                order.id,
                `Referral repeat order: ${total}€`
              )
            }
          }
        }
      } catch (referralError) {
        console.error("Failed to process referral points:", referralError)
        // Don't fail order creation if referral processing fails
      }
    }

    // Award points to order owner for own purchase (if not using webhook)
    if (!paymentIntentId && !offlineMethod) {
      // Only if not using Stripe (webhook handles Stripe orders)
      try {
        const ownPurchasePoints = await calculatePoints("OWN_PURCHASE", Number(total))
        if (ownPurchasePoints > 0) {
          await awardPoints(
            actorUserId,
            ownPurchasePoints,
            "AFFILIATE_PURCHASE",
            order.id,
            `Purchase points: ${total}€`
          )
        }
      } catch (pointsError) {
        console.error("Failed to award purchase points:", pointsError)
        // Don't fail order creation if points fail
      }
    }

    // Clear cart
    await clearUserCart(cart.id)

    // Create notification for admin users when a new order is placed
    try {
      const offlineNote = offlineMethod
        ? " (awaiting MBWay / bank transfer — confirm payment in admin)"
        : ""
      await db.notification.create({
        data: {
          type: "ORDER",
          title: offlineMethod ? "New order — manual payment" : "New Order",
          message: `New order #${order.id.slice(0, 8)} from ${user?.name || user?.email || "Customer"} - ${formatPrice(total)}${offlineNote}`,
          linkUrl: `/admin/orders/${order.id}`,
          metadata: {
            orderId: order.id,
            userId: actorUserId,
            total: total.toString(),
            totalFormatted: formatPrice(total),
            customerName: user?.name || null,
            customerEmail: user?.email || null,
            paymentMode: offlineMethod ? "manual" : "online",
          },
        },
      })
    } catch (notificationError) {
      // Log notification error but don't fail the order creation
      console.error("Failed to create order notification:", notificationError)
    }

    try {
      await maybeSendAdminNewOrderEmail(order.id)
    } catch (adminEmailError) {
      console.error("Failed to send admin new-order email:", adminEmailError)
    }

    // Immediate payment (card/Klarna via paymentIntent) — send confirmation invoice PDF
    // Offline (MB Way / bank) — send awaiting-payment email (+ proforma PDF)
    try {
      if (!offlineMethod && paymentIntentId) {
        await maybeSendOrderConfirmation(order.id)
      } else if (offlineMethod) {
        await maybeSendAwaitingPaymentEmail(order.id)
      }
    } catch (emailError) {
      console.error("Failed to send order email:", emailError)
    }

    return respond(order, { status: 201 })
  } catch (error) {
    console.error("Failed to create order:", error)
    return NextResponse.json(
      { error: "Failed to create order" },
      { status: 500 }
    )
  }
}

