import bcrypt from "bcryptjs"
import { randomBytes } from "crypto"
import { db } from "@/lib/db"
import { assertGuestCartEligible } from "@/lib/guest-purchase"
import {
  clearGuestCartCookieHeader,
  findGuestCartByToken,
  readGuestToken,
} from "@/lib/guest-cart"
import { cartWithTrainingInclude, isCartEmpty } from "@/lib/cart-training"

export type GuestCheckoutActorResult =
  | { ok: true; userId: string; clearGuestCookie: true }
  | { ok: false; status: number; error: string; code?: string }

function extractGuestContact(body: {
  shippingStructured?: {
    email?: string
    firstName?: string
    lastName?: string
    phone?: string
  }
  shippingAddress?: string
  guestEmail?: string
  guestName?: string
}): { email: string; name: string; phone?: string } | null {
  const structuredEmail = body.shippingStructured?.email?.trim()
  const structuredName = [body.shippingStructured?.firstName, body.shippingStructured?.lastName]
    .map((p) => (p || "").trim())
    .filter(Boolean)
    .join(" ")
  const structuredPhone = body.shippingStructured?.phone?.trim()

  if (structuredEmail) {
    return {
      email: structuredEmail.toLowerCase(),
      name: structuredName || body.guestName?.trim() || "Guest",
      phone: structuredPhone,
    }
  }

  if (typeof body.guestEmail === "string" && body.guestEmail.trim()) {
    return {
      email: body.guestEmail.trim().toLowerCase(),
      name: body.guestName?.trim() || "Guest",
      phone: structuredPhone,
    }
  }

  // shippingAddress may be a JSON string from checkout
  if (typeof body.shippingAddress === "string" && body.shippingAddress.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(body.shippingAddress) as {
        email?: string
        firstName?: string
        lastName?: string
        phone?: string
      }
      if (parsed.email?.trim()) {
        return {
          email: parsed.email.trim().toLowerCase(),
          name:
            [parsed.firstName, parsed.lastName]
              .map((p) => (p || "").trim())
              .filter(Boolean)
              .join(" ") || "Guest",
          phone: parsed.phone?.trim(),
        }
      }
    } catch {
      /* ignore */
    }
  }

  return null
}

/**
 * Turn a guest cart + checkout email into a real User + owned cart.
 * Existing accounts must sign in (does not bypass certification).
 */
export async function resolveGuestCheckoutActor(
  body: Record<string, unknown>
): Promise<GuestCheckoutActorResult> {
  const contact = extractGuestContact(body as never)
  if (!contact?.email || !contact.email.includes("@")) {
    return {
      ok: false,
      status: 400,
      error: "Email is required for guest checkout",
      code: "GUEST_EMAIL_REQUIRED",
    }
  }

  const token = await readGuestToken()
  const guestCart = await findGuestCartByToken(token)
  if (!guestCart) {
    return { ok: false, status: 400, error: "Cart is empty", code: "CART_EMPTY" }
  }

  const cart = await db.cart.findUnique({
    where: { id: guestCart.id },
    include: cartWithTrainingInclude,
  })
  if (!cart || isCartEmpty(cart)) {
    return { ok: false, status: 400, error: "Cart is empty", code: "CART_EMPTY" }
  }

  if (cart.trainingItems.length > 0) {
    return {
      ok: false,
      status: 403,
      error: "Training bookings require a signed-in account",
      code: "LOGIN_REQUIRED",
    }
  }

  const eligible = await assertGuestCartEligible(cart.items.map((i) => i.productId))
  if (!eligible.canPurchase) {
    return {
      ok: false,
      status: 403,
      error:
        eligible.error ||
        "One or more products require certification. Please sign in.",
      code: eligible.code || "CERTIFICATION_REQUIRED",
    }
  }

  const banned = await db.bannedEmail.findUnique({
    where: { email: contact.email },
  })
  if (banned) {
    return {
      ok: false,
      status: 403,
      error: "This email cannot place orders. Please contact support.",
      code: "EMAIL_BANNED",
    }
  }

  const existing = await db.user.findUnique({
    where: { email: contact.email },
    select: { id: true },
  })
  if (existing) {
    return {
      ok: false,
      status: 409,
      error: "An account already exists for this email. Please sign in to checkout.",
      code: "SIGN_IN_REQUIRED",
    }
  }

  const passwordHash = await bcrypt.hash(randomBytes(32).toString("hex"), 10)
  const user = await db.user.create({
    data: {
      email: contact.email,
      password: passwordHash,
      name: contact.name,
      phone: contact.phone || null,
      role: "USER",
      certificationStatus: "NONE",
      emailVerifiedAt: null,
    },
    select: { id: true },
  })

  // Claim guest cart as this user's cart (no second cart row).
  const userCart = await db.cart.findUnique({ where: { userId: user.id } })
  if (userCart) {
    // Unexpected — merge then delete guest
    for (const item of cart.items) {
      const existingItem = await db.cartItem.findUnique({
        where: {
          cartId_productId: { cartId: userCart.id, productId: item.productId },
        },
      })
      if (existingItem) {
        await db.cartItem.update({
          where: { id: existingItem.id },
          data: { quantity: existingItem.quantity + item.quantity },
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
    await db.cartItem.deleteMany({ where: { cartId: cart.id } })
    await db.cart.delete({ where: { id: cart.id } })
  } else {
    await db.cart.update({
      where: { id: cart.id },
      data: { userId: user.id, guestToken: null },
    })
  }

  return { ok: true, userId: user.id, clearGuestCookie: true }
}

export { clearGuestCartCookieHeader }
