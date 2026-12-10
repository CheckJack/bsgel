export const SHOP_AI_MAX_MESSAGE_CHARS = 1200;
export const SHOP_AI_MAX_HISTORY_MESSAGES = 16;
export const SHOP_AI_MAX_HISTORY_CHARS = 12_000;
export const SHOP_AI_RATE_LIMITS = {
  user: { perMinute: 20, perDay: 300 },
  guest: { perMinute: 8, perDay: 60 },
} as const;
/** Ceiling on all guest messages per day, so anonymous traffic can't run up the AI bill. */
export const SHOP_AI_GUEST_DAILY_BUDGET = 3000;

export type ShopAiAudience = "admins" | "signed-in" | "everyone";

/**
 * Who can see and use the assistant. Customers must not see it until launch,
 * so this stays "admins". Widening it is a deliberate code change.
 */
export const SHOP_AI_AUDIENCE = "admins" as ShopAiAudience;

/** Server switch. Off (or unset) means the API answers 404 for everyone. */
export function isShopAiEnabled(): boolean {
  return process.env.ENABLE_SHOP_AI === "true";
}

/** Client switch, inlined at build time. Off means the launcher code is never loaded. */
export function isShopAiEnabledClient(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_SHOP_AI === "true";
}

export function canUseShopAi(viewer: { signedIn: boolean; role?: string | null }): boolean {
  if (SHOP_AI_AUDIENCE === "everyone") return true;
  if (SHOP_AI_AUDIENCE === "signed-in") return viewer.signedIn;
  return viewer.signedIn && viewer.role === "ADMIN";
}

/** Routes where the assistant must never appear (admin area, auth, payment). */
export function isShopAiHiddenPath(pathname: string | null | undefined): boolean {
  if (!pathname) return true;
  return (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/home-hero/preview") ||
    pathname.startsWith("/checkout") ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/coming-soon"
  );
}
