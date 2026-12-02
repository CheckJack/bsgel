import { google } from "googleapis";
import {
  getGoogleServiceAccount,
  getGscSiteUrl,
  toGa4Date,
} from "@/lib/performance/integrations/config";
import { withPerformanceCache } from "@/lib/performance/integrations/cache";
import { money } from "@/lib/financials";

export type GscSummary = {
  connected: boolean;
  clicks: number;
  impressions: number;
  ctr: number | null;
  position: number | null;
  topQueries: Array<{
    query: string;
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  }>;
  topPages: Array<{
    page: string;
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  }>;
  error?: string;
};

function authOrNull() {
  const sa = getGoogleServiceAccount();
  if (!sa) return null;
  return new google.auth.JWT({
    email: sa.client_email,
    key: sa.private_key,
    scopes: ["https://www.googleapis.com/auth/webmasters.readonly"],
  });
}

export async function fetchSearchConsole(
  start: Date,
  end: Date
): Promise<GscSummary> {
  const empty: GscSummary = {
    connected: false,
    clicks: 0,
    impressions: 0,
    ctr: null,
    position: null,
    topQueries: [],
    topPages: [],
  };

  const auth = authOrNull();
  if (!auth) return empty;

  const siteUrl = getGscSiteUrl();
  const cacheKey = `gsc:${siteUrl}:${toGa4Date(start)}:${toGa4Date(end)}`;

  return withPerformanceCache(cacheKey, 3600, async () => {
    try {
      const webmasters = google.webmasters({ version: "v3", auth });
      const startDate = toGa4Date(start);
      const endDate = toGa4Date(end);

      const [totals, queries, pages] = await Promise.all([
        webmasters.searchanalytics.query({
          siteUrl,
          requestBody: {
            startDate,
            endDate,
            dimensions: [],
            rowLimit: 1,
          },
        }),
        webmasters.searchanalytics.query({
          siteUrl,
          requestBody: {
            startDate,
            endDate,
            dimensions: ["query"],
            rowLimit: 20,
          },
        }),
        webmasters.searchanalytics.query({
          siteUrl,
          requestBody: {
            startDate,
            endDate,
            dimensions: ["page"],
            rowLimit: 20,
          },
        }),
      ]);

      const totalRow = totals.data.rows?.[0];
      const clicks = Number(totalRow?.clicks || 0);
      const impressions = Number(totalRow?.impressions || 0);
      const ctr =
        totalRow?.ctr != null ? money(Number(totalRow.ctr) * 100) : null;
      const position =
        totalRow?.position != null ? money(Number(totalRow.position)) : null;

      const topQueries = (queries.data.rows || []).map((r) => ({
        query: r.keys?.[0] || "",
        clicks: Number(r.clicks || 0),
        impressions: Number(r.impressions || 0),
        ctr: money(Number(r.ctr || 0) * 100),
        position: money(Number(r.position || 0)),
      }));

      const topPages = (pages.data.rows || []).map((r) => ({
        page: r.keys?.[0] || "",
        clicks: Number(r.clicks || 0),
        impressions: Number(r.impressions || 0),
        ctr: money(Number(r.ctr || 0) * 100),
        position: money(Number(r.position || 0)),
      }));

      return {
        connected: true,
        clicks,
        impressions,
        ctr,
        position,
        topQueries,
        topPages,
      };
    } catch (err) {
      console.error("[gsc] failed:", err);
      return {
        ...empty,
        connected: true,
        error: err instanceof Error ? err.message : "Search Console request failed",
      };
    }
  });
}
