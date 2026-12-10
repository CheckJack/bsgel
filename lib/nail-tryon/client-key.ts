import { randomUUID } from "crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { NAIL_TRYON_GUEST_COOKIE } from "@/lib/nail-tryon/config";

export function nailTryOnClientKeyForUser(userId: string): string {
  return `user:${userId}`;
}

export function nailTryOnClientKeyForGuest(guestId: string): string {
  return `guest:${guestId}`;
}

/**
 * Resolve a durable visitor key for rate limits.
 * Logged-in → user:{id}. Guest → guest:{cookie uuid} (creates cookie if missing).
 */
export function resolveNailTryOnClientKey(
  req: NextRequest,
  userId: string | null
): { clientKey: string; setCookie?: string } {
  if (userId) {
    return { clientKey: nailTryOnClientKeyForUser(userId) };
  }

  const existing = req.cookies.get(NAIL_TRYON_GUEST_COOKIE)?.value?.trim();
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
    return { clientKey: nailTryOnClientKeyForGuest(existing) };
  }

  const guestId = randomUUID().replace(/-/g, "").slice(0, 32);
  return {
    clientKey: nailTryOnClientKeyForGuest(guestId),
    setCookie: guestId,
  };
}

export function applyNailTryOnGuestCookie(
  res: NextResponse,
  guestId: string | undefined
): NextResponse {
  if (!guestId) return res;
  res.cookies.set({
    name: NAIL_TRYON_GUEST_COOKIE,
    value: guestId,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  return res;
}
