import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { money } from "@/lib/financials";
import {
  PERFORMANCE_ADS_CHANNELS,
  parsePerformancePeriod,
} from "@/lib/performance";
import {
  fetchGoogleAds,
  fetchMetaAds,
  integrationStatuses,
} from "@/lib/performance/integrations";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const sp = req.nextUrl.searchParams;
    const period = parsePerformancePeriod({
      period: sp.get("period"),
      from: sp.get("from"),
      to: sp.get("to"),
    });

    const [googleAds, metaAds, manual] = await Promise.all([
      fetchGoogleAds(period.start, period.end),
      fetchMetaAds(period.start, period.end),
      db.performanceManualMetric.findMany({
        where: {
          channel: { in: [...PERFORMANCE_ADS_CHANNELS] },
          periodStart: { lte: period.end },
          periodEnd: { gte: period.start },
        },
        orderBy: { periodEnd: "desc" },
        take: 100,
      }),
    ]);

    const manualByChannel: Record<string, number> = {
      GOOGLE_ADS: 0,
      META_ADS: 0,
    };
    for (const m of manual) {
      if (m.metricKey === "spend") {
        manualByChannel[m.channel] = money(
          (manualByChannel[m.channel] || 0) + Number(m.value)
        );
      }
    }

    return NextResponse.json({
      period: {
        start: period.start.toISOString(),
        end: period.end.toISOString(),
        label: period.label,
      },
      googleAds,
      metaAds,
      manualSpend: manualByChannel,
      manualMetrics: manual.map((m) => ({
        ...m,
        value: Number(m.value),
      })),
      integrations: integrationStatuses().filter(
        (s) => s.id === "google_ads" || s.id === "meta_ads"
      ),
      totals: {
        spend: money(
          (googleAds.connected ? googleAds.spend : manualByChannel.GOOGLE_ADS) +
            (metaAds.connected ? metaAds.spend : manualByChannel.META_ADS)
        ),
        clicks:
          (googleAds.connected ? googleAds.clicks : 0) +
          (metaAds.connected ? metaAds.clicks : 0),
        impressions:
          (googleAds.connected ? googleAds.impressions : 0) +
          (metaAds.connected ? metaAds.impressions : 0),
      },
    });
  } catch (err) {
    console.error("[performance/ads]", err);
    return NextResponse.json(
      { error: "Failed to load ads performance" },
      { status: 500 }
    );
  }
}
