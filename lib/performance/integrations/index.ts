export * from "@/lib/performance/integrations/config";
export * from "@/lib/performance/integrations/ga4";
export * from "@/lib/performance/integrations/search-console";
export * from "@/lib/performance/integrations/google-ads";
export * from "@/lib/performance/integrations/meta-ads";
export * from "@/lib/performance/integrations/instagram";
export * from "@/lib/performance/integrations/facebook-page";
export * from "@/lib/performance/integrations/linkedin";
export * from "@/lib/performance/integrations/tiktok";
export {
  loadSocialPerformance,
  mergeSocialTotals,
} from "@/lib/performance/integrations/social";
export { clearPerformanceCache } from "@/lib/performance/integrations/cache";

import { fetchGa4Traffic, fetchGa4BlogViews } from "@/lib/performance/integrations/ga4";
import { fetchSearchConsole } from "@/lib/performance/integrations/search-console";
import { fetchGoogleAds } from "@/lib/performance/integrations/google-ads";
import { fetchMetaAds } from "@/lib/performance/integrations/meta-ads";
import { loadSocialPerformance } from "@/lib/performance/integrations/social";
import { integrationStatuses } from "@/lib/performance/integrations/config";
import { money } from "@/lib/financials";

export async function loadExternalPerformance(start: Date, end: Date) {
  const [ga4, gsc, googleAds, metaAds, blogViews, social] = await Promise.all([
    fetchGa4Traffic(start, end),
    fetchSearchConsole(start, end),
    fetchGoogleAds(start, end),
    fetchMetaAds(start, end),
    fetchGa4BlogViews(start, end),
    loadSocialPerformance(start, end),
  ]);

  const apiAdSpend = money(
    (googleAds.connected ? googleAds.spend : 0) +
      (metaAds.connected ? metaAds.spend : 0)
  );

  return {
    ga4,
    gsc,
    googleAds,
    metaAds,
    blogViews,
    social,
    apiAdSpend,
    integrations: integrationStatuses().map((i) => ({
      id: i.id,
      name: i.name,
      status: i.status,
      feeds: i.feeds,
      missing: i.missing,
    })),
  };
}
