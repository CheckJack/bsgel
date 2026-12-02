import { money } from "@/lib/financials";
import type { SocialPerformanceBundle } from "@/lib/performance/integrations/social";

export type GoalAutoContext = {
  productSales: number;
  trainingSales: number;
  netSales: number;
  sessions: number | null;
  organicClicks: number | null;
  blogViews: number | null;
  googleAdsSpend: number | null;
  metaAdsSpend: number | null;
  social: SocialPerformanceBundle | null;
  /** Latest manual metric values by channel → metricKey */
  manualSocial: Record<string, Record<string, number>>;
};

/**
 * Derive a live "current" value from connectedSources when possible.
 * Returns null when no source can supply a number (keep stored currentValue).
 */
export function resolveLiveGoalCurrent(
  connectedSources: string[],
  ctx: GoalAutoContext
): { value: number; from: string[] } | null {
  if (!connectedSources.length) return null;

  const parts: Array<{ source: string; value: number }> = [];

  for (const raw of connectedSources) {
    const s = raw.trim().toLowerCase();
    switch (s) {
      case "orders":
        parts.push({ source: "orders", value: ctx.netSales });
        break;
      case "training":
        parts.push({ source: "training", value: ctx.trainingSales });
        break;
      case "ga4":
        if (ctx.sessions != null) {
          parts.push({ source: "ga4", value: ctx.sessions });
        }
        break;
      case "search_console":
        if (ctx.organicClicks != null) {
          parts.push({ source: "search_console", value: ctx.organicClicks });
        }
        break;
      case "blog":
        if (ctx.blogViews != null) {
          parts.push({ source: "blog", value: ctx.blogViews });
        }
        break;
      case "google_ads":
        if (ctx.googleAdsSpend != null) {
          parts.push({ source: "google_ads", value: ctx.googleAdsSpend });
        }
        break;
      case "meta_ads":
        if (ctx.metaAdsSpend != null) {
          parts.push({ source: "meta_ads", value: ctx.metaAdsSpend });
        }
        break;
      case "instagram":
      case "facebook":
      case "tiktok":
      case "linkedin":
      case "quora":
      case "threads":
      case "twitter": {
        const channel = s.toUpperCase();
        const live = ctx.social?.byChannel[channel];
        const followers =
          live?.connected && live.followers != null
            ? live.followers
            : ctx.manualSocial[channel]?.followers;
        if (followers != null) {
          parts.push({ source: s, value: followers });
        }
        break;
      }
      default:
        break;
    }
  }

  if (!parts.length) return null;

  // Single source → that value. Multiple → sum (works for spend / multi-channel followers).
  const value = money(parts.reduce((sum, p) => sum + p.value, 0));
  return { value, from: parts.map((p) => p.source) };
}
