import { BetaAnalyticsDataClient } from "@google-analytics/data";
import {
  getGa4PropertyId,
  getGoogleServiceAccount,
  toGa4Date,
} from "@/lib/performance/integrations/config";
import { withPerformanceCache } from "@/lib/performance/integrations/cache";
import { money } from "@/lib/financials";

export type Ga4TrafficSummary = {
  connected: boolean;
  sessions: number;
  users: number;
  pageViews: number;
  bounceRate: number | null;
  avgSessionDuration: number | null;
  conversions: number | null;
  timeSeries: Array<{ date: string; sessions: number; users: number; pageViews: number }>;
  topPages: Array<{ path: string; pageViews: number; sessions: number }>;
  error?: string;
};

export type Ga4BlogViews = {
  connected: boolean;
  byPath: Record<string, number>;
  totalBlogViews: number;
  error?: string;
};

function clientOrNull() {
  const sa = getGoogleServiceAccount();
  const propertyId = getGa4PropertyId();
  if (!sa || !propertyId) return null;
  const client = new BetaAnalyticsDataClient({
    credentials: {
      client_email: sa.client_email,
      private_key: sa.private_key,
    },
    projectId: sa.project_id,
  });
  return { client, property: `properties/${propertyId}` };
}

export async function fetchGa4Traffic(
  start: Date,
  end: Date
): Promise<Ga4TrafficSummary> {
  const empty: Ga4TrafficSummary = {
    connected: false,
    sessions: 0,
    users: 0,
    pageViews: 0,
    bounceRate: null,
    avgSessionDuration: null,
    conversions: null,
    timeSeries: [],
    topPages: [],
  };

  const ctx = clientOrNull();
  if (!ctx) return empty;

  const cacheKey = `ga4:traffic:${toGa4Date(start)}:${toGa4Date(end)}`;
  return withPerformanceCache(cacheKey, 3600, async () => {
    try {
      const [summaryRes, seriesRes, pagesRes] = await Promise.all([
        ctx.client.runReport({
          property: ctx.property,
          dateRanges: [
            { startDate: toGa4Date(start), endDate: toGa4Date(end) },
          ],
          metrics: [
            { name: "sessions" },
            { name: "totalUsers" },
            { name: "screenPageViews" },
            { name: "bounceRate" },
            { name: "averageSessionDuration" },
            { name: "conversions" },
          ],
        }),
        ctx.client.runReport({
          property: ctx.property,
          dateRanges: [
            { startDate: toGa4Date(start), endDate: toGa4Date(end) },
          ],
          dimensions: [{ name: "date" }],
          metrics: [
            { name: "sessions" },
            { name: "totalUsers" },
            { name: "screenPageViews" },
          ],
          orderBys: [{ dimension: { dimensionName: "date" } }],
        }),
        ctx.client.runReport({
          property: ctx.property,
          dateRanges: [
            { startDate: toGa4Date(start), endDate: toGa4Date(end) },
          ],
          dimensions: [{ name: "pagePath" }],
          metrics: [{ name: "screenPageViews" }, { name: "sessions" }],
          orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
          limit: 20,
        }),
      ]);

      const row = summaryRes[0]?.rows?.[0]?.metricValues || [];
      const sessions = Number(row[0]?.value || 0);
      const users = Number(row[1]?.value || 0);
      const pageViews = Number(row[2]?.value || 0);
      const bounceRate = row[3]?.value != null ? money(Number(row[3].value) * 100) : null;
      const avgSessionDuration =
        row[4]?.value != null ? money(Number(row[4].value)) : null;
      const conversions =
        row[5]?.value != null ? Number(row[5].value) : null;

      const timeSeries = (seriesRes[0]?.rows || []).map((r) => {
        const raw = r.dimensionValues?.[0]?.value || "";
        const date = raw.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");
        return {
          date,
          sessions: Number(r.metricValues?.[0]?.value || 0),
          users: Number(r.metricValues?.[1]?.value || 0),
          pageViews: Number(r.metricValues?.[2]?.value || 0),
        };
      });

      const topPages = (pagesRes[0]?.rows || []).map((r) => ({
        path: r.dimensionValues?.[0]?.value || "/",
        pageViews: Number(r.metricValues?.[0]?.value || 0),
        sessions: Number(r.metricValues?.[1]?.value || 0),
      }));

      return {
        connected: true,
        sessions,
        users,
        pageViews,
        bounceRate,
        avgSessionDuration,
        conversions,
        timeSeries,
        topPages,
      };
    } catch (err) {
      console.error("[ga4] traffic failed:", err);
      return {
        ...empty,
        connected: true,
        error: err instanceof Error ? err.message : "GA4 request failed",
      };
    }
  });
}

export async function fetchGa4BlogViews(
  start: Date,
  end: Date
): Promise<Ga4BlogViews> {
  const empty: Ga4BlogViews = {
    connected: false,
    byPath: {},
    totalBlogViews: 0,
  };
  const ctx = clientOrNull();
  if (!ctx) return empty;

  const cacheKey = `ga4:blog:${toGa4Date(start)}:${toGa4Date(end)}`;
  return withPerformanceCache(cacheKey, 3600, async () => {
    try {
      const [res] = await ctx.client.runReport({
        property: ctx.property,
        dateRanges: [{ startDate: toGa4Date(start), endDate: toGa4Date(end) }],
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }],
        dimensionFilter: {
          filter: {
            fieldName: "pagePath",
            stringFilter: {
              matchType: "BEGINS_WITH",
              value: "/blog",
            },
          },
        },
        limit: 200,
      });

      const byPath: Record<string, number> = {};
      let total = 0;
      for (const row of res.rows || []) {
        const path = row.dimensionValues?.[0]?.value || "";
        const views = Number(row.metricValues?.[0]?.value || 0);
        byPath[path] = views;
        // Prefer article paths, still count listing
        total += views;
      }

      return { connected: true, byPath, totalBlogViews: total };
    } catch (err) {
      console.error("[ga4] blog views failed:", err);
      return {
        ...empty,
        connected: true,
        error: err instanceof Error ? err.message : "GA4 blog request failed",
      };
    }
  });
}
