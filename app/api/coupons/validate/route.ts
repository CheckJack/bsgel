import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { calculateCouponDiscount } from "@/lib/coupons/apply-coupon"
import { resolveEffectiveUnitPrice } from "@/lib/pricing/effective-price"

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { code, subtotal, cartItems } = body

    if (!code || typeof code !== "string" || code.trim().length === 0) {
      return NextResponse.json(
        { error: "Coupon code is required" },
        { status: 400 }
      )
    }

    if (subtotal !== undefined && (typeof subtotal !== "number" || subtotal < 0 || isNaN(subtotal))) {
      return NextResponse.json(
        { error: "Subtotal must be a valid non-negative number" },
        { status: 400 }
      )
    }

    if (cartItems !== undefined && !Array.isArray(cartItems)) {
      return NextResponse.json(
        { error: "Cart items must be an array" },
        { status: 400 }
      )
    }

    const coupon = await db.coupon.findUnique({
      where: { code: code.toUpperCase().trim() },
    })

    if (!coupon) {
      return NextResponse.json(
        { error: "Invalid coupon code" },
        { status: 404 }
      )
    }

    if (!coupon.isActive) {
      return NextResponse.json(
        { error: "This coupon is not active" },
        { status: 400 }
      )
    }

    const now = new Date()
    if (coupon.validFrom && now < coupon.validFrom) {
      return NextResponse.json(
        { error: "This coupon is not yet valid" },
        { status: 400 }
      )
    }

    if (coupon.validUntil && now > coupon.validUntil) {
      return NextResponse.json(
        { error: "This coupon has expired" },
        { status: 400 }
      )
    }

    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return NextResponse.json(
        { error: "This coupon has reached its usage limit" },
        { status: 400 }
      )
    }

    if (coupon.userUsageLimit) {
      const userNotifications = await db.notification.findMany({
        where: { type: "ORDER" },
      })

      const userCouponCount = userNotifications.filter((notification) => {
        const metadata = notification.metadata as any
        return (
          metadata?.userId === session.user.id &&
          metadata?.couponCode === coupon.code
        )
      }).length

      if (userCouponCount >= coupon.userUsageLimit) {
        return NextResponse.json(
          {
            error: `You have reached the maximum usage limit (${coupon.userUsageLimit}) for this coupon`,
          },
          { status: 400 }
        )
      }
    }

    const rawItems = Array.isArray(cartItems) ? cartItems : []
    const productIds = rawItems
      .map((item: any) => item?.productId)
      .filter((id: unknown): id is string => typeof id === "string" && id.length > 0)

    const products =
      productIds.length > 0
        ? await db.product.findMany({
            where: { id: { in: productIds } },
            select: {
              id: true,
              price: true,
              salePrice: true,
              categoryId: true,
              showcasingSections: true,
            },
          })
        : []

    const productById = new Map(products.map((p) => [p.id, p]))

    const items = rawItems
      .map((item: any) => {
        const productId = typeof item?.productId === "string" ? item.productId : ""
        const product = productById.get(productId)
        if (!product) return null
        const quantity = Math.max(0, parseInt(String(item?.quantity ?? 1), 10) || 0)
        if (quantity <= 0) return null
        return {
          productId,
          quantity,
          unitPrice: resolveEffectiveUnitPrice(product.price, product.salePrice),
          categoryId: product.categoryId,
          showcasingSections: product.showcasingSections || [],
        }
      })
      .filter(Boolean) as Array<{
      productId: string
      quantity: number
      unitPrice: number
      categoryId: string | null
      showcasingSections: string[]
    }>

    const cartSubtotal =
      typeof subtotal === "number" && Number.isFinite(subtotal)
        ? subtotal
        : items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)

    const discountResult = calculateCouponDiscount({
      coupon,
      items,
      cartSubtotal,
      deliveryEstimate: 10,
    })

    if (!discountResult.ok) {
      return NextResponse.json({ error: discountResult.error }, { status: 400 })
    }

    const grantsFreeShipping = Boolean(coupon.freeShipping)
    const forcesPaidShipping =
      !grantsFreeShipping && Boolean(coupon.forcePaidShipping)

    return NextResponse.json({
      valid: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        freeShipping: grantsFreeShipping,
        forcePaidShipping: forcesPaidShipping,
      },
      discountAmount: discountResult.discountAmount.toFixed(2),
      eligibleSubtotal: discountResult.eligibleSubtotal.toFixed(2),
      freeShipping: grantsFreeShipping,
      forcePaidShipping: forcesPaidShipping,
    })
  } catch (error) {
    console.error("Failed to validate coupon:", error)
    return NextResponse.json(
      { error: "Failed to validate coupon" },
      { status: 500 }
    )
  }
}
