import {
  getMetaAdsConfig,
  toGa4Date,
} from "@/lib/performance/integrations/config";
import { withPerformanceCache } from "@/lib/performance/integrations/cache";
import { money } from "@/lib/financials";

export type MetaAdsSummary = {
  connected: boolean;
  spend: number;
  clicks: number;
  impressions: number;
  reach: number;
  cpc: number | null;
  ctr: number | null;
  campaigns: Array<{
    name: string;
    spend: number;
    clicks: number;
    impressions: number;
  }>;
  error?: string;
};

export async function fetchMetaAds(
  start: Date,
  end: Date
): Promise<MetaAdsSummary> {
  const empty: MetaAdsSummary = {
    connected: false,
    spend: 0,
    clicks: 0,
    impressions: 0,
    reach: 0,
    cpc: null,
    ctr: null,
    campaigns: [],
  };

  const cfg = getMetaAdsConfig();
  if (!cfg.accessToken || !cfg.accountId) return empty;

  const cacheKey = `meta:${cfg.accountId}:${toGa4Date(start)}:${toGa4Date(end)}`;
  return withPerformanceCache(cacheKey, 3600, async () => {
    try {
      const account = `act_${cfg.accountId}`;
      const timeRange = JSON.stringify({
        since: toGa4Date(start),
        until: toGa4Date(end),
      });

      const insightsUrl = new URL(
        `https://graph.facebook.com/v21.0/${account}/insights`
      );
      insightsUrl.searchParams.set(
        "fields",
        "spend,clicks,impressions,reach,cpc,ctr"
      );
      insightsUrl.searchParams.set("time_range", timeRange);
      insightsUrl.searchParams.set("level", "account");
      insightsUrl.searchParams.set("access_token", cfg.accessToken);

      const campaignsUrl = new URL(
        `https://graph.facebook.com/v21.0/${account}/insights`
      );
      campaignsUrl.searchParams.set(
        "fields",
        "campaign_name,spend,clicks,impressions"
      );
      campaignsUrl.searchParams.set("time_range", timeRange);
      campaignsUrl.searchParams.set("level", "campaign");
      campaignsUrl.searchParams.set("limit", "20");
      campaignsUrl.searchParams.set("access_token", cfg.accessToken);

      const [insightsRes, campaignsRes] = await Promise.all([
        fetch(insightsUrl),
        fetch(campaignsUrl),
      ]);

      const insightsJson = (await insightsRes.json()) as {
        data?: Array<Record<string, string>>;
        error?: { message?: string };
      };
      const campaignsJson = (await campaignsRes.json()) as {
        data?: Array<Record<string, string>>;
        error?: { message?: string };
      };

      if (!insightsRes.ok) {
        return {
          ...empty,
          connected: true,
          error: insightsJson.error?.message || "Meta Ads insights failed",
        };
      }

      const row = insightsJson.data?.[0] || {};
      const spend = money(Number(row.spend || 0));
      const clicks = Number(row.clicks || 0);
      const impressions = Number(row.impressions || 0);
      const reach = Number(row.reach || 0);

      const campaigns = (campaignsJson.data || [])
        .map((c) => ({
          name: c.campaign_name || "Campaign",
          spend: money(Number(c.spend || 0)),
          clicks: Number(c.clicks || 0),
          impressions: Number(c.impressions || 0),
        }))
        .sort((a, b) => b.spend - a.spend);

      return {
        connected: true,
        spend,
        clicks,
        impressions,
        reach,
        cpc: row.cpc != null ? money(Number(row.cpc)) : null,
        ctr: row.ctr != null ? money(Number(row.ctr)) : null,
        campaigns,
        error: campaignsJson.error?.message,
      };
    } catch (err) {
      console.error("[meta-ads] failed:", err);
      return {
        ...empty,
        connected: true,
        error: err instanceof Error ? err.message : "Meta Ads request failed",
      };
    }
  });
}
