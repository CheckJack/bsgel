import {
  getInstagramConfig,
  toGa4Date,
  toUnixSeconds,
} from "@/lib/performance/integrations/config";
import { withPerformanceCache } from "@/lib/performance/integrations/cache";

export type SocialChannelSummary = {
  connected: boolean;
  channel: "INSTAGRAM" | "FACEBOOK" | "TIKTOK" | "LINKEDIN";
  followers: number | null;
  reach: number | null;
  impressions: number | null;
  engagements: number | null;
  views: number | null;
  username?: string | null;
  error?: string;
};

export async function fetchInstagram(
  start: Date,
  end: Date
): Promise<SocialChannelSummary> {
  const empty: SocialChannelSummary = {
    connected: false,
    channel: "INSTAGRAM",
    followers: null,
    reach: null,
    impressions: null,
    engagements: null,
    views: null,
  };

  const cfg = getInstagramConfig();
  if (!cfg.accessToken || !cfg.accountId) return empty;

  const cacheKey = `ig:${cfg.accountId}:${toGa4Date(start)}:${toGa4Date(end)}`;
  return withPerformanceCache(cacheKey, 3600, async () => {
    try {
      const profileUrl = new URL(
        `https://graph.facebook.com/v21.0/${cfg.accountId}`
      );
      profileUrl.searchParams.set(
        "fields",
        "followers_count,media_count,username,name"
      );
      profileUrl.searchParams.set("access_token", cfg.accessToken);

      const insightsUrl = new URL(
        `https://graph.facebook.com/v21.0/${cfg.accountId}/insights`
      );
      insightsUrl.searchParams.set("metric", "reach,views,total_interactions");
      insightsUrl.searchParams.set("period", "day");
      insightsUrl.searchParams.set("metric_type", "total_value");
      insightsUrl.searchParams.set("since", String(toUnixSeconds(start)));
      insightsUrl.searchParams.set("until", String(toUnixSeconds(end)));
      insightsUrl.searchParams.set("access_token", cfg.accessToken);

      const [profileRes, insightsRes] = await Promise.all([
        fetch(profileUrl),
        fetch(insightsUrl),
      ]);

      const profile = (await profileRes.json()) as {
        followers_count?: number;
        username?: string;
        error?: { message?: string };
      };
      const insights = (await insightsRes.json()) as {
        data?: Array<{
          name?: string;
          total_value?: { value?: number };
          values?: Array<{ value?: number }>;
        }>;
        error?: { message?: string };
      };

      if (!profileRes.ok) {
        return {
          ...empty,
          connected: true,
          error: profile.error?.message || "Instagram profile failed",
        };
      }

      const metricMap: Record<string, number> = {};
      for (const row of insights.data || []) {
        const name = row.name || "";
        const total =
          row.total_value?.value ??
          (row.values || []).reduce((s, v) => s + Number(v.value || 0), 0);
        metricMap[name] = Number(total || 0);
      }

      return {
        connected: true,
        channel: "INSTAGRAM",
        followers:
          profile.followers_count != null
            ? Number(profile.followers_count)
            : null,
        reach: metricMap.reach ?? null,
        impressions: metricMap.views ?? null,
        engagements: metricMap.total_interactions ?? null,
        views: metricMap.views ?? null,
        username: profile.username || null,
        error: insightsRes.ok ? undefined : insights.error?.message,
      };
    } catch (err) {
      console.error("[instagram] failed:", err);
      return {
        ...empty,
        connected: true,
        error: err instanceof Error ? err.message : "Instagram request failed",
      };
    }
  });
}
