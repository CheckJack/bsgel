import { db } from "@/lib/db";
import { NAIL_TRYON_COST_EUR, NAIL_TRYON_LIMITS } from "@/lib/nail-tryon/config";

/** Start of current UTC calendar day (durable across restarts / instances). */
export function nailTryOnDayStart(now = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

export async function countNailTryOnUsageToday(now = new Date()): Promise<number> {
  return db.nailTryOnUsage.count({
    where: { createdAt: { gte: nailTryOnDayStart(now) } },
  });
}

/**
 * Global shared daily pool for ALL users.
 * Returns daily_limit when the site-wide cap is reached.
 */
export async function checkNailTryOnRateLimit(): Promise<
  | { ok: true; used: number; remaining: number }
  | { ok: false; reason: "daily_limit"; retryAfterSec: number; used: number; remaining: number }
> {
  const now = new Date();
  const used = await countNailTryOnUsageToday(now);
  const cap = NAIL_TRYON_LIMITS.globalPerDay;
  const remaining = Math.max(0, cap - used);

  if (used >= cap) {
    const nextDay = new Date(nailTryOnDayStart(now));
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    return {
      ok: false,
      reason: "daily_limit",
      retryAfterSec: Math.max(1, Math.ceil((nextDay.getTime() - now.getTime()) / 1000)),
      used,
      remaining: 0,
    };
  }

  return { ok: true, used, remaining };
}

export async function recordNailTryOnUsage(input: {
  userId: string | null;
  productSlug: string;
  productName: string;
  model: string;
}): Promise<void> {
  await db.nailTryOnUsage.create({
    data: {
      userId: input.userId || undefined,
      productSlug: input.productSlug,
      productName: input.productName,
      model: input.model,
      costEur: NAIL_TRYON_COST_EUR,
    },
  });
}
