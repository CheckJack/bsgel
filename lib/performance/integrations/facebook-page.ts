import {
  getFacebookPageConfig,
  toGa4Date,
  toUnixSeconds,
} from "@/lib/performance/integrations/config";
import { withPerformanceCache } from "@/lib/performance/integrations/cache";
import type { SocialChannelSummary } from "@/lib/performance/integrations/instagram";

export async function fetchFacebookPage(
  start: Date,
  end: Date
): Promise<SocialChannelSummary> {
  const empty: SocialChannelSummary = {
    connected: false,
    channel: "FACEBOOK",
    followers: null,
    reach: null,
    impressions: null,
    engagements: null,
    views: null,
  };

  const cfg = getFacebookPageConfig();
  if (!cfg.accessToken || !cfg.pageId) return empty;

  const cacheKey = `fb:${cfg.pageId}:${toGa4Date(start)}:${toGa4Date(end)}`;
  return withPerformanceCache(cacheKey, 3600, async () => {
    try {
      const profileUrl = new URL(
        `https://graph.facebook.com/v21.0/${cfg.pageId}`
      );
      profileUrl.searchParams.set(
        "fields",
        "name,fan_count,followers_count"
      );
      profileUrl.searchParams.set("access_token", cfg.accessToken);

      const insightsUrl = new URL(
        `https://graph.facebook.com/v21.0/${cfg.pageId}/insights`
      );
      insightsUrl.searchParams.set(
        "metric",
        "page_impressions_unique,page_post_engagements,page_views_total"
      );
      insightsUrl.searchParams.set("period", "day");
      insightsUrl.searchParams.set("since", String(toUnixSeconds(start)));
      insightsUrl.searchParams.set("until", String(toUnixSeconds(end)));
      insightsUrl.searchParams.set("access_token", cfg.accessToken);

      const [profileRes, insightsRes] = await Promise.all([
        fetch(profileUrl),
        fetch(insightsUrl),
      ]);

      const profile = (await profileRes.json()) as {
        name?: string;
        fan_count?: number;
        followers_count?: number;
        error?: { message?: string };
      };
      const insights = (await insightsRes.json()) as {
        data?: Array<{
          name?: string;
          values?: Array<{ value?: number }>;
        }>;
        error?: { message?: string };
      };

      if (!profileRes.ok) {
        return {
          ...empty,
          connected: true,
          error: profile.error?.message || "Facebook Page profile failed",
        };
      }

      const metricMap: Record<string, number> = {};
      for (const row of insights.data || []) {
        const name = row.name || "";
        const sum = (row.values || []).reduce(
          (s, v) => s + Number(v.value || 0),
          0
        );
        metricMap[name] = sum;
      }

      const followers =
        profile.followers_count != null
          ? Number(profile.followers_count)
          : profile.fan_count != null
            ? Number(profile.fan_count)
            : null;

      return {
        connected: true,
        channel: "FACEBOOK",
        followers,
        reach: metricMap.page_impressions_unique ?? null,
        impressions: metricMap.page_impressions_unique ?? null,
        engagements: metricMap.page_post_engagements ?? null,
        views: metricMap.page_views_total ?? null,
        username: profile.name || null,
        error: insightsRes.ok ? undefined : insights.error?.message,
      };
    } catch (err) {
      console.error("[facebook-page] failed:", err);
      return {
        ...empty,
        connected: true,
        error:
          err instanceof Error ? err.message : "Facebook Page request failed",
      };
    }
  });
}
