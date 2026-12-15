import { randomUUID } from "crypto"
import { cookies } from "next/headers"
import { db } from "@/lib/db"

export const GUEST_CART_COOKIE = "bsgel_guest_cart"
const COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 30 // 30 days

export function newGuestToken(): string {
  return randomUUID().replace(/-/g, "")
}

export async function readGuestToken(): Promise<string | null> {
  const jar = await cookies()
  const value = jar.get(GUEST_CART_COOKIE)?.value?.trim()
  return value || null
}

export function guestCartCookieHeader(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : ""
  return `${GUEST_CART_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE_SEC}${secure}`
}

export function clearGuestCartCookieHeader(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : ""
  return `${GUEST_CART_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
}

/** Find or create a guest cart for the cookie token (creates token if missing). */
export async function getOrCreateGuestCart(existingToken?: string | null) {
  let token = existingToken?.trim() || (await readGuestToken())
  let createdToken: string | null = null

  if (!token) {
    token = newGuestToken()
    createdToken = token
  }

  let cart = await db.cart.findUnique({
    where: { guestToken: token },
  })

  if (!cart) {
    cart = await db.cart.create({
      data: { guestToken: token, userId: null },
    })
    createdToken = createdToken || token
  }

  return { cart, token, setCookie: createdToken }
}

export async function findGuestCartByToken(token: string | null | undefined) {
  if (!token?.trim()) return null
  return db.cart.findUnique({
    where: { guestToken: token.trim() },
  })
}

/**
 * When a user signs in, move guest cart lines into their user cart (once),
 * then drop the guest cart + cookie.
 */
export async function mergeGuestCartIntoUser(userId: string, guestToken: string | null) {
  if (!guestToken?.trim()) return false

  const guestCart = await db.cart.findUnique({
    where: { guestToken: guestToken.trim() },
    include: { items: true, trainingItems: true },
  })
  if (!guestCart) return false

  let userCart = await db.cart.findUnique({ where: { userId } })
  if (!userCart) {
    userCart = await db.cart.create({ data: { userId } })
  }

  for (const item of guestCart.items) {
    const existing = await db.cartItem.findUnique({
      where: {
        cartId_productId: { cartId: userCart.id, productId: item.productId },
      },
    })
    if (existing) {
      await db.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + item.quantity },
      })
    } else {
      await db.cartItem.create({
        data: {
          cartId: userCart.id,
          productId: item.productId,
          quantity: item.quantity,
        },
      })
    }
  }

  // Training stays login-only — drop any guest training rows if present
  if (guestCart.trainingItems.length > 0) {
    await db.cartTrainingItem.deleteMany({ where: { cartId: guestCart.id } })
  }

  await db.cartItem.deleteMany({ where: { cartId: guestCart.id } })
  await db.cart.delete({ where: { id: guestCart.id } })
  return true
}
