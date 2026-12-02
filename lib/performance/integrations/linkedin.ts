import {
  getLinkedInConfig,
  toGa4Date,
} from "@/lib/performance/integrations/config";
import { withPerformanceCache } from "@/lib/performance/integrations/cache";
import type { SocialChannelSummary } from "@/lib/performance/integrations/instagram";

export async function fetchLinkedIn(
  _start: Date,
  _end: Date
): Promise<SocialChannelSummary> {
  const empty: SocialChannelSummary = {
    connected: false,
    channel: "LINKEDIN",
    followers: null,
    reach: null,
    impressions: null,
    engagements: null,
    views: null,
  };

  const cfg = getLinkedInConfig();
  if (!cfg.accessToken || !cfg.organizationId) return empty;

  const cacheKey = `li:${cfg.organizationId}:${toGa4Date(_start)}:${toGa4Date(_end)}`;
  return withPerformanceCache(cacheKey, 3600, async () => {
    try {
      const urn = `urn:li:organization:${cfg.organizationId}`;
      const url = new URL(
        `https://api.linkedin.com/v2/networkSizes/${encodeURIComponent(urn)}`
      );
      url.searchParams.set("edgeType", "CompanyFollowedByMember");

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          "X-Restli-Protocol-Version": "2.0.0",
        },
      });
      const json = (await res.json()) as {
        firstDegreeSize?: number;
        message?: string;
        status?: number;
      };

      if (!res.ok) {
        return {
          ...empty,
          connected: true,
          error: json.message || `LinkedIn networkSizes failed (${res.status})`,
        };
      }

      return {
        connected: true,
        channel: "LINKEDIN",
        followers:
          json.firstDegreeSize != null ? Number(json.firstDegreeSize) : null,
        reach: null,
        impressions: null,
        engagements: null,
        views: null,
      };
    } catch (err) {
      console.error("[linkedin] failed:", err);
      return {
        ...empty,
        connected: true,
        error: err instanceof Error ? err.message : "LinkedIn request failed",
      };
    }
  });
}
