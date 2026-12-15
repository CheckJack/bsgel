import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { z } from "zod"
import { validateQuantity } from "@/lib/stock"
import { readGuestToken } from "@/lib/guest-cart"

const updateCartItemSchema = z.object({
  quantity: z.number().int().positive(),
})

async function assertCartItemAccess(cartItem: {
  cart: { userId: string | null; guestToken: string | null }
}) {
  const session = await getServerSession(authOptions)
  if (session?.user?.id && cartItem.cart.userId === session.user.id) {
    return { ok: true as const, guest: false }
  }
  const guestToken = await readGuestToken()
  if (guestToken && cartItem.cart.guestToken === guestToken) {
    return { ok: true as const, guest: true }
  }
  return { ok: false as const }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await req.json()

    const validationResult = updateCartItemSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid input", details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const { quantity } = validationResult.data

    const cartItem = await db.cartItem.findUnique({
      where: { id },
      include: { cart: true },
    })

    if (!cartItem) {
      return NextResponse.json({ error: "Cart item not found" }, { status: 404 })
    }

    const access = await assertCartItemAccess(cartItem)
    if (!access.ok) {
      const session = await getServerSession(authOptions)
      if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const check = await validateQuantity(cartItem.productId, quantity)
    if (!check.ok) {
      if (check.code === "INSUFFICIENT_STOCK" && check.available > 0) {
        await db.cartItem.update({
          where: { id },
          data: { quantity: check.available },
        })
        return NextResponse.json(
          {
            error: "INSUFFICIENT_STOCK",
            available: check.available,
            productId: cartItem.productId,
            partial: true,
          },
          { status: 409 }
        )
      }
      return NextResponse.json(
        {
          error: check.code,
          available: check.available,
          productId: cartItem.productId,
        },
        { status: 409 }
      )
    }

    await db.cartItem.update({
      where: { id },
      data: { quantity },
    })

    return NextResponse.json({ message: "Cart item updated" })
  } catch (error) {
    console.error("Failed to update cart item:", error)
    return NextResponse.json({ error: "Failed to update cart item" }, { status: 500 })
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const cartItem = await db.cartItem.findUnique({
      where: { id },
      include: { cart: true },
    })

    if (!cartItem) {
      return NextResponse.json({ error: "Cart item not found" }, { status: 404 })
    }

    const access = await assertCartItemAccess(cartItem)
    if (!access.ok) {
      const session = await getServerSession(authOptions)
      if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await db.cartItem.delete({
      where: { id },
    })

    return NextResponse.json({ message: "Item removed from cart" })
  } catch (error) {
    console.error("Failed to remove cart item:", error)
    return NextResponse.json({ error: "Failed to remove cart item" }, { status: 500 })
  }
}
