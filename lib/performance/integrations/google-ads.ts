import {
  getGoogleAdsConfig,
  toGa4Date,
} from "@/lib/performance/integrations/config";
import { withPerformanceCache } from "@/lib/performance/integrations/cache";
import { money } from "@/lib/financials";

export type GoogleAdsSummary = {
  connected: boolean;
  spend: number;
  clicks: number;
  impressions: number;
  conversions: number;
  ctr: number | null;
  cpc: number | null;
  campaigns: Array<{
    name: string;
    spend: number;
    clicks: number;
    impressions: number;
    conversions: number;
  }>;
  error?: string;
};

/**
 * Google Ads REST (v26) using OAuth refresh token.
 * Developer-token header optional (sunset 2026; Cloud project access).
 * Micros → EUR (divide by 1_000_000).
 */
export async function fetchGoogleAds(
  start: Date,
  end: Date
): Promise<GoogleAdsSummary> {
  const empty: GoogleAdsSummary = {
    connected: false,
    spend: 0,
    clicks: 0,
    impressions: 0,
    conversions: 0,
    ctr: null,
    cpc: null,
    campaigns: [],
  };

  const cfg = getGoogleAdsConfig();
  // Developer token was sunset (2026); header is optional/ignored by Google,
  // but still sent when present for older API compatibility.
  if (!cfg.customerId || !cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    return empty;
  }

  const cacheKey = `gads:${cfg.customerId}:${toGa4Date(start)}:${toGa4Date(end)}`;
  return withPerformanceCache(cacheKey, 3600, async () => {
    try {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          refresh_token: cfg.refreshToken,
          grant_type: "refresh_token",
        }),
      });
      const tokenJson = (await tokenRes.json()) as {
        access_token?: string;
        error?: string;
      };
      if (!tokenRes.ok || !tokenJson.access_token) {
        return {
          ...empty,
          connected: true,
          error: tokenJson.error || "Google Ads OAuth failed",
        };
      }

      const query = `
        SELECT
          campaign.name,
          metrics.cost_micros,
          metrics.clicks,
          metrics.impressions,
          metrics.conversions
        FROM campaign
        WHERE segments.date BETWEEN '${toGa4Date(start)}' AND '${toGa4Date(end)}'
          AND campaign.status != 'REMOVED'
      `;

      const headers: Record<string, string> = {
        Authorization: `Bearer ${tokenJson.access_token}`,
        "Content-Type": "application/json",
      };
      if (cfg.developerToken && cfg.developerToken !== "unused") {
        headers["developer-token"] = cfg.developerToken;
      }
      if (cfg.loginCustomerId) {
        headers["login-customer-id"] = cfg.loginCustomerId;
      }

      const res = await fetch(
        `https://googleads.googleapis.com/v26/customers/${cfg.customerId}/googleAds:searchStream`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ query }),
        }
      );

      if (!res.ok) {
        const text = await res.text();
        return {
          ...empty,
          connected: true,
          error: `Google Ads API ${res.status}: ${text.slice(0, 240)}`,
        };
      }

      const batches = (await res.json()) as Array<{
        results?: Array<{
          campaign?: { name?: string };
          metrics?: {
            costMicros?: string;
            clicks?: string;
            impressions?: string;
            conversions?: number;
          };
        }>;
      }>;

      const campaigns: GoogleAdsSummary["campaigns"] = [];
      let spend = 0;
      let clicks = 0;
      let impressions = 0;
      let conversions = 0;

      for (const batch of Array.isArray(batches) ? batches : [batches]) {
        for (const row of batch.results || []) {
          const cost = Number(row.metrics?.costMicros || 0) / 1_000_000;
          const c = Number(row.metrics?.clicks || 0);
          const i = Number(row.metrics?.impressions || 0);
          const conv = Number(row.metrics?.conversions || 0);
          spend += cost;
          clicks += c;
          impressions += i;
          conversions += conv;
          campaigns.push({
            name: row.campaign?.name || "Campaign",
            spend: money(cost),
            clicks: c,
            impressions: i,
            conversions: money(conv),
          });
        }
      }

      campaigns.sort((a, b) => b.spend - a.spend);

      return {
        connected: true,
        spend: money(spend),
        clicks,
        impressions,
        conversions: money(conversions),
        ctr: impressions > 0 ? money((clicks / impressions) * 100) : null,
        cpc: clicks > 0 ? money(spend / clicks) : null,
        campaigns: campaigns.slice(0, 20),
      };
    } catch (err) {
      console.error("[google-ads] failed:", err);
      return {
        ...empty,
        connected: true,
        error: err instanceof Error ? err.message : "Google Ads request failed",
      };
    }
  });
}
