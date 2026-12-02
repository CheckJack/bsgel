export const PERFORMANCE_GOAL_CATEGORIES = [
  "SALES",
  "TRAINING",
  "PAID_ADS",
  "SEO",
  "CONTENT",
  "SOCIAL",
  "OTHER",
] as const;

export type PerformanceGoalCategoryValue =
  (typeof PERFORMANCE_GOAL_CATEGORIES)[number];

export const PERFORMANCE_GOAL_STATUSES = [
  "ON_TRACK",
  "AT_RISK",
  "MISSED",
  "COMPLETED",
] as const;

export type PerformanceGoalStatusValue =
  (typeof PERFORMANCE_GOAL_STATUSES)[number];

export const PERFORMANCE_METRIC_CHANNELS = [
  "INSTAGRAM",
  "FACEBOOK",
  "TIKTOK",
  "LINKEDIN",
  "QUORA",
  "THREADS",
  "TWITTER",
  "GOOGLE_ADS",
  "META_ADS",
  "OTHER",
] as const;

export type PerformanceMetricChannelValue =
  (typeof PERFORMANCE_METRIC_CHANNELS)[number];

export const PERFORMANCE_SOCIAL_CHANNELS = [
  "INSTAGRAM",
  "FACEBOOK",
  "TIKTOK",
  "LINKEDIN",
  "QUORA",
  "THREADS",
  "TWITTER",
] as const;

/** Channels with live API clients in Performance V3. */
export const PERFORMANCE_SOCIAL_API_CHANNELS = [
  "INSTAGRAM",
  "FACEBOOK",
  "TIKTOK",
  "LINKEDIN",
] as const;

/** Prefer CSV / manual entry (weak or restricted APIs). */
export const PERFORMANCE_SOCIAL_MANUAL_ONLY_CHANNELS = [
  "QUORA",
  "THREADS",
  "TWITTER",
] as const;

export const PERFORMANCE_ADS_CHANNELS = ["GOOGLE_ADS", "META_ADS"] as const;

export const PERFORMANCE_METRIC_KEYS = [
  "spend",
  "impressions",
  "clicks",
  "reach",
  "followers",
  "engagements",
  "views",
  "conversions",
] as const;

export const PERFORMANCE_DATA_SOURCES = [
  "orders",
  "training",
  "ga4",
  "search_console",
  "google_ads",
  "meta_ads",
  "blog",
  "instagram",
  "facebook",
  "tiktok",
  "linkedin",
  "quora",
  "threads",
  "twitter",
  "manual",
] as const;

export type PerformanceDataSourceValue =
  (typeof PERFORMANCE_DATA_SOURCES)[number];

export const PERFORMANCE_UNITS = ["EUR", "PERCENT", "COUNT", "OTHER"] as const;

export function isPerformanceGoalCategory(
  v: unknown
): v is PerformanceGoalCategoryValue {
  return (
    typeof v === "string" &&
    (PERFORMANCE_GOAL_CATEGORIES as readonly string[]).includes(v)
  );
}

export function isPerformanceGoalStatus(
  v: unknown
): v is PerformanceGoalStatusValue {
  return (
    typeof v === "string" &&
    (PERFORMANCE_GOAL_STATUSES as readonly string[]).includes(v)
  );
}

export function isPerformanceMetricChannel(
  v: unknown
): v is PerformanceMetricChannelValue {
  return (
    typeof v === "string" &&
    (PERFORMANCE_METRIC_CHANNELS as readonly string[]).includes(v)
  );
}

export function parseConnectedSources(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((x): x is string => typeof x === "string" && x.length > 0);
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === "string")
        : [];
    } catch {
      return raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}
