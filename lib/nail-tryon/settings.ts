import { db } from "@/lib/db";
import {
  isNailTryOnEnvEnabled,
  NAIL_TRYON_ENABLED_SETTING_KEY,
} from "@/lib/nail-tryon/config";

/**
 * Runtime on/off (admin toggle in DB), gated by ENABLE_NAIL_TRYON env.
 * Missing DB row defaults to on when env is enabled.
 */
export async function getNailTryOnEnabled(): Promise<boolean> {
  if (!isNailTryOnEnvEnabled()) return false;

  try {
    const row = await db.systemSettings.findUnique({
      where: { key: NAIL_TRYON_ENABLED_SETTING_KEY },
    });
    if (!row) return true;
    return row.value === "true";
  } catch {
    // Fail closed for paid AI if settings are unavailable.
    return false;
  }
}

export async function setNailTryOnEnabled(enabled: boolean): Promise<void> {
  await db.systemSettings.upsert({
    where: { key: NAIL_TRYON_ENABLED_SETTING_KEY },
    update: {
      value: enabled ? "true" : "false",
      description:
        "When false, nail try-on is hidden site-wide and the generate API returns 404.",
    },
    create: {
      key: NAIL_TRYON_ENABLED_SETTING_KEY,
      value: enabled ? "true" : "false",
      description:
        "When false, nail try-on is hidden site-wide and the generate API returns 404.",
    },
  });
}
