/** Higher-quality primary (~€0.09); Pro as busy fallback. */
export const NAIL_TRYON_MODELS = ["gemini-3.1-flash-image", "gemini-3-pro-image"] as const;
export const NAIL_TRYON_MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const NAIL_TRYON_ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** Shared pool for ALL users combined (not per-person). ~€0.09 each → ~€5.40/day at full use. */
export const NAIL_TRYON_LIMITS = {
  globalPerDay: 60,
  /** Max successful generations per visitor (logged-in or guest) per UTC day. */
  perClientPerDay: 5,
} as const;
/** Estimated Gemini image cost per successful generation (EUR). */
export const NAIL_TRYON_COST_EUR = 0.09;

export const NAIL_TRYON_ENABLED_SETTING_KEY = "nailTryOnEnabled";
export const NAIL_TRYON_GUEST_COOKIE = "bs_nty_cid";

export type NailTryOnAudience = "admins" | "signed-in" | "everyone";

/**
 * Who can use the try-on. Live for everyone (signed in or not).
 * Chatbot / shop AI is unrelated and stays separately gated.
 */
export const NAIL_TRYON_AUDIENCE = "everyone" as NailTryOnAudience;

/** Env kill-switch: must be true or the feature stays off regardless of admin toggle. */
export function isNailTryOnEnvEnabled(): boolean {
  return process.env.ENABLE_NAIL_TRYON === "true";
}

/** Client bundle switch, inlined at build time. Off means the try-on code is never loaded. */
export function isNailTryOnEnabledClient(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_NAIL_TRYON === "true";
}

export function canUseNailTryOn(viewer: { signedIn: boolean; role?: string | null }): boolean {
  if (NAIL_TRYON_AUDIENCE === "everyone") return true;
  if (NAIL_TRYON_AUDIENCE === "signed-in") return viewer.signedIn;
  return viewer.signedIn && viewer.role === "ADMIN";
}
