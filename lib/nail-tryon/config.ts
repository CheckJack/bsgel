/** Cheaper primary model (~3–4¢); keep previous Flash as busy fallback. Revert to ["gemini-3.1-flash-image", "gemini-3-pro-image"] if quality is worse. */
export const NAIL_TRYON_MODELS = ["gemini-2.5-flash-image", "gemini-3.1-flash-image"] as const;
export const NAIL_TRYON_MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const NAIL_TRYON_ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** Shared pool for ALL users combined (not per-person). ~€0.03 each → ~€1.80/day at full use. */
export const NAIL_TRYON_LIMITS = { globalPerDay: 60 } as const;
/** Estimated Gemini image cost per successful generation (EUR). */
export const NAIL_TRYON_COST_EUR = 0.03;

export type NailTryOnAudience = "admins" | "signed-in" | "everyone";

/**
 * Who can use the try-on. Live for everyone (signed in or not).
 * Chatbot / shop AI is unrelated and stays separately gated.
 */
export const NAIL_TRYON_AUDIENCE = "everyone" as NailTryOnAudience;

/** Server switch. Off (or unset) means the API answers 404 for everyone. */
export function isNailTryOnEnabled(): boolean {
  return process.env.ENABLE_NAIL_TRYON === "true";
}

/** Client switch, inlined at build time. Off means the try-on code is never loaded. */
export function isNailTryOnEnabledClient(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_NAIL_TRYON === "true";
}

export function canUseNailTryOn(viewer: { signedIn: boolean; role?: string | null }): boolean {
  if (NAIL_TRYON_AUDIENCE === "everyone") return true;
  if (NAIL_TRYON_AUDIENCE === "signed-in") return viewer.signedIn;
  return viewer.signedIn && viewer.role === "ADMIN";
}
