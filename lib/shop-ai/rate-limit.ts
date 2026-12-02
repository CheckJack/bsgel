import { SHOP_AI_GUEST_DAILY_BUDGET, SHOP_AI_RATE_LIMITS } from "@/lib/shop-ai/config";

const MINUTE_MS = 60_000;
const MAX_TRACKED_KEYS = 10_000;

const minuteHits = new Map<string, number[]>();
const dailyCounts = new Map<string, { day: string; count: number }>();
let guestBudget = { day: "", count: 0 };

export type ShopAiRateLimitResult =
  | { ok: true }
  | { ok: false; reason: "rate_limited" | "daily_limit"; retryAfterSec: number };

function today(now: number) {
  return new Date(now).toISOString().slice(0, 10);
}

function secondsUntilTomorrow(now: number) {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  return Math.max(60, Math.ceil((next.getTime() - now) / 1000));
}

function prune(now: number) {
  if (minuteHits.size > MAX_TRACKED_KEYS) {
    minuteHits.forEach((hits, key) => {
      if (!hits.length || hits[hits.length - 1]! < now - MINUTE_MS) minuteHits.delete(key);
    });
  }
  if (dailyCounts.size > MAX_TRACKED_KEYS) {
    const day = today(now);
    dailyCounts.forEach((entry, key) => {
      if (entry.day !== day) dailyCounts.delete(key);
    });
  }
}

/**
 * In-memory per-visitor limits (fine for a single PM2 process; resets on restart).
 * Signed-in users are keyed by user id, guests by IP, with stricter guest limits.
 */
export function checkShopAiRateLimit(key: string, tier: "user" | "guest"): ShopAiRateLimitResult {
  const now = Date.now();
  const day = today(now);
  const limits = SHOP_AI_RATE_LIMITS[tier];
  prune(now);

  const daily = dailyCounts.get(key);
  const dailyCount = daily?.day === day ? daily.count : 0;
  if (dailyCount >= limits.perDay) {
    return { ok: false, reason: "daily_limit", retryAfterSec: secondsUntilTomorrow(now) };
  }
  if (tier === "guest" && guestBudget.day === day && guestBudget.count >= SHOP_AI_GUEST_DAILY_BUDGET) {
    return { ok: false, reason: "daily_limit", retryAfterSec: secondsUntilTomorrow(now) };
  }

  const recent = (minuteHits.get(key) || []).filter((ts) => ts > now - MINUTE_MS);
  if (recent.length >= limits.perMinute) {
    minuteHits.set(key, recent);
    const retryAfterSec = Math.max(1, Math.ceil((recent[0]! + MINUTE_MS - now) / 1000));
    return { ok: false, reason: "rate_limited", retryAfterSec };
  }

  recent.push(now);
  minuteHits.set(key, recent);
  dailyCounts.set(key, { day, count: dailyCount + 1 });
  if (tier === "guest") {
    guestBudget = { day, count: (guestBudget.day === day ? guestBudget.count : 0) + 1 };
  }
  return { ok: true };
}
