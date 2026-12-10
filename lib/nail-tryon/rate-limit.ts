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

export async function countNailTryOnUsageTodayForClient(
  clientKey: string,
  now = new Date()
): Promise<number> {
  return db.nailTryOnUsage.count({
    where: {
      clientKey,
      createdAt: { gte: nailTryOnDayStart(now) },
    },
  });
}

function secondsUntilNextUtcDay(now: Date): number {
  const nextDay = new Date(nailTryOnDayStart(now));
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  return Math.max(1, Math.ceil((nextDay.getTime() - now.getTime()) / 1000));
}

/**
 * Global shared daily pool + per-visitor daily cap.
 * remaining = min(global left, personal left).
 */
export async function checkNailTryOnRateLimit(clientKey: string): Promise<
  | { ok: true; used: number; remaining: number; personalUsed: number; personalRemaining: number }
  | {
      ok: false;
      reason: "daily_limit" | "personal_limit";
      retryAfterSec: number;
      used: number;
      remaining: number;
      personalUsed: number;
      personalRemaining: number;
    }
> {
  const now = new Date();
  const [used, personalUsed] = await Promise.all([
    countNailTryOnUsageToday(now),
    countNailTryOnUsageTodayForClient(clientKey, now),
  ]);

  const globalCap = NAIL_TRYON_LIMITS.globalPerDay;
  const personalCap = NAIL_TRYON_LIMITS.perClientPerDay;
  const globalRemaining = Math.max(0, globalCap - used);
  const personalRemaining = Math.max(0, personalCap - personalUsed);
  const remaining = Math.min(globalRemaining, personalRemaining);

  if (personalUsed >= personalCap) {
    return {
      ok: false,
      reason: "personal_limit",
      retryAfterSec: secondsUntilNextUtcDay(now),
      used,
      remaining: 0,
      personalUsed,
      personalRemaining: 0,
    };
  }

  if (used >= globalCap) {
    return {
      ok: false,
      reason: "daily_limit",
      retryAfterSec: secondsUntilNextUtcDay(now),
      used,
      remaining: 0,
      personalUsed,
      personalRemaining,
    };
  }

  return {
    ok: true,
    used,
    remaining,
    personalUsed,
    personalRemaining,
  };
}

export async function recordNailTryOnUsage(input: {
  userId: string | null;
  clientKey: string;
  productSlug: string;
  productName: string;
  model: string;
}): Promise<void> {
  await db.nailTryOnUsage.create({
    data: {
      userId: input.userId || undefined,
      clientKey: input.clientKey,
      productSlug: input.productSlug,
      productName: input.productName,
      model: input.model,
      costEur: NAIL_TRYON_COST_EUR,
    },
  });
}
