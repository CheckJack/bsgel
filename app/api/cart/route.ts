import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { canUserPurchaseProduct } from "@/lib/certifications"
import { canGuestPurchaseProduct } from "@/lib/guest-purchase"
import {
  clearGuestCartCookieHeader,
  getOrCreateGuestCart,
  guestCartCookieHeader,
  mergeGuestCartIntoUser,
  readGuestToken,
} from "@/lib/guest-cart"
import { clampCartItemsToStock, clampCartItemsToStockByCartId } from "@/lib/stock"
import { resolveCartQuantity, upsertCartItem, upsertCartItemByCartId } from "@/lib/stock-cart"
import {
  cartWithTrainingInclude,
  clearUserCart,
  decimalToString,
  serializeTrainingCartItem,
} from "@/lib/cart-training"

function serializeProductCartItems(
  items: Array<{
    id: string
    quantity: number
    product: {
      id: string
      slug?: string
      name: string
      price: unknown
      salePrice: unknown
      image: string | null
      description: string | null
      categoryId: string | null
      stockQuantity: number | null
      outOfStock: boolean
      category: { id: string; name: string; slug: string } | null
    }
  }>
) {
  return items.map((item) => ({
    id: item.id,
    product: {
      id: item.product.id,
      slug: item.product.slug,
      name: item.product.name,
      price: decimalToString(item.product.price as never),
      salePrice:
        item.product.salePrice == null
          ? null
          : decimalToString(item.product.salePrice as never),
      image: item.product.image,
      description: item.product.description,
      categoryId: item.product.categoryId,
      stockQuantity: item.product.stockQuantity,
      outOfStock: item.product.outOfStock,
      category: item.product.category
        ? {
            id: item.product.category.id,
            name: item.product.category.name,
            slug: item.product.category.slug,
          }
        : null,
    },
    quantity: item.quantity,
  }))
}

function withGuestCookie(res: NextResponse, setCookie: string | null | undefined) {
  if (setCookie) {
    res.headers.append("Set-Cookie", guestCartCookieHeader(setCookie))
  }
  return res
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    // Logged-in: existing behaviour (+ optional one-time guest merge)
    if (session?.user?.id) {
      const guestToken = await readGuestToken()
      if (guestToken) {
        await mergeGuestCartIntoUser(session.user.id, guestToken)
      }

      const cart = await db.cart.findUnique({
        where: { userId: session.user.id },
        include: cartWithTrainingInclude,
      })

      if (!cart) {
        const empty = NextResponse.json({ items: [], trainingItems: [], guest: false })
        if (guestToken) empty.headers.append("Set-Cookie", clearGuestCartCookieHeader())
        return empty
      }

      await clampCartItemsToStock(session.user.id)
      const refreshed = await db.cart.findUnique({
        where: { userId: session.user.id },
        include: cartWithTrainingInclude,
      })
      if (!refreshed) {
        const empty = NextResponse.json({ items: [], trainingItems: [], guest: false })
        if (guestToken) empty.headers.append("Set-Cookie", clearGuestCartCookieHeader())
        return empty
      }

      const res = NextResponse.json({
        items: serializeProductCartItems(refreshed.items),
        trainingItems: refreshed.trainingItems.map(serializeTrainingCartItem),
        guest: false,
      })
      if (guestToken) res.headers.append("Set-Cookie", clearGuestCartCookieHeader())
      return res
    }

    // Guest cart
    const token = await readGuestToken()
    if (!token) {
      return NextResponse.json({ items: [], trainingItems: [], guest: true })
    }

    const cart = await db.cart.findUnique({
      where: { guestToken: token },
      include: cartWithTrainingInclude,
    })
    if (!cart) {
      return NextResponse.json({ items: [], trainingItems: [], guest: true })
    }

    await clampCartItemsToStockByCartId(cart.id)
    const refreshed = await db.cart.findUnique({
      where: { id: cart.id },
      include: cartWithTrainingInclude,
    })
    if (!refreshed) {
      return NextResponse.json({ items: [], trainingItems: [], guest: true })
    }

    return NextResponse.json({
      items: serializeProductCartItems(refreshed.items),
      trainingItems: [], // guests never keep training
      guest: true,
    })
  } catch (error: any) {
    console.error("Failed to fetch cart:", error)
    return NextResponse.json(
      {
        error: "Failed to fetch cart",
        details: error?.message || "Unknown error",
      },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)
    const body = await req.json()
    const { productId, quantity } = body

    if (!productId || typeof productId !== "string" || productId.trim().length === 0) {
      return NextResponse.json({ error: "Valid product ID is required" }, { status: 400 })
    }

    if (!quantity || typeof quantity !== "number" || quantity <= 0 || !Number.isInteger(quantity)) {
      return NextResponse.json(
        { error: "Quantity must be a positive integer" },
        { status: 400 }
      )
    }

    // ——— Logged-in path (unchanged certification checks) ———
    if (session?.user?.id) {
      let cart = await db.cart.findUnique({
        where: { userId: session.user.id },
      })

      if (!cart) {
        cart = await db.cart.create({
          data: { userId: session.user.id },
        })
      }

      const existingItem = await db.cartItem.findUnique({
        where: {
          cartId_productId: {
            cartId: cart.id,
            productId,
          },
        },
      })

      const existingQty = existingItem?.quantity ?? 0
      const resolved = await resolveCartQuantity(productId, quantity, existingQty)

      if (!resolved.ok) {
        const product = await db.product.findUnique({
          where: { id: productId },
          select: { stockQuantity: true },
        })
        const available = product?.stockQuantity ?? 0
        if (resolved.body.error === "INSUFFICIENT_STOCK" && available > existingQty) {
          const clampedQty = available
          await upsertCartItem(session.user.id, productId, clampedQty)
          return NextResponse.json(
            {
              ...resolved.body,
              partial: true,
              addedQuantity: clampedQty - existingQty,
            },
            { status: 409 }
          )
        }
        return NextResponse.json(resolved.body, { status: 409 })
      }

      const accessCheck = await canUserPurchaseProduct(session.user.id, productId)
      if (!accessCheck.canPurchase) {
        return NextResponse.json(
          {
            error: accessCheck.error || "You do not have permission to purchase this product",
            code: accessCheck.code || "CERTIFICATION_REQUIRED",
            categoryName: accessCheck.categoryName,
            certificationName: accessCheck.certificationName,
          },
          { status: 403 }
        )
      }

      await upsertCartItem(session.user.id, productId, resolved.quantity)
      return NextResponse.json({ message: "Item added to cart", quantity: resolved.quantity })
    }

    // ——— Guest path: only no-cert products ———
    const guestAccess = await canGuestPurchaseProduct(productId)
    if (!guestAccess.canPurchase) {
      return NextResponse.json(
        {
          error:
            guestAccess.error ||
            "Sign in required to purchase this product",
          code: guestAccess.code || "CERTIFICATION_REQUIRED",
          categoryName: guestAccess.categoryName,
          certificationName: guestAccess.certificationName,
          requiresLogin: true,
        },
        { status: 403 }
      )
    }

    const { cart, setCookie } = await getOrCreateGuestCart()

    const existingItem = await db.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId: cart.id,
          productId,
        },
      },
    })

    const existingQty = existingItem?.quantity ?? 0
    const resolved = await resolveCartQuantity(productId, quantity, existingQty)

    if (!resolved.ok) {
      const product = await db.product.findUnique({
        where: { id: productId },
        select: { stockQuantity: true },
      })
      const available = product?.stockQuantity ?? 0
      if (resolved.body.error === "INSUFFICIENT_STOCK" && available > existingQty) {
        const clampedQty = available
        await upsertCartItemByCartId(cart.id, productId, clampedQty)
        return withGuestCookie(
          NextResponse.json(
            {
              ...resolved.body,
              partial: true,
              addedQuantity: clampedQty - existingQty,
            },
            { status: 409 }
          ),
          setCookie
        )
      }
      return withGuestCookie(NextResponse.json(resolved.body, { status: 409 }), setCookie)
    }

    await upsertCartItemByCartId(cart.id, productId, resolved.quantity)
    return withGuestCookie(
      NextResponse.json({
        message: "Item added to cart",
        quantity: resolved.quantity,
        guest: true,
      }),
      setCookie
    )
  } catch (error) {
    console.error("Failed to add item to cart:", error)
    return NextResponse.json({ error: "Failed to add item to cart" }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const session = await getServerSession(authOptions)

    if (session?.user?.id) {
      const cart = await db.cart.findUnique({
        where: { userId: session.user.id },
      })
      if (cart) {
        await clearUserCart(cart.id)
      }
      return NextResponse.json({ message: "Cart cleared" })
    }

    const token = await readGuestToken()
    if (token) {
      const cart = await db.cart.findUnique({ where: { guestToken: token } })
      if (cart) {
        await clearUserCart(cart.id)
        await db.cart.delete({ where: { id: cart.id } }).catch(() => null)
      }
    }
    const res = NextResponse.json({ message: "Cart cleared", guest: true })
    res.headers.append("Set-Cookie", clearGuestCartCookieHeader())
    return res
  } catch (error) {
    console.error("Failed to clear cart:", error)
    return NextResponse.json({ error: "Failed to clear cart" }, { status: 500 })
  }
}
