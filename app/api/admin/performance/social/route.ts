import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { money } from "@/lib/financials";
import {
  PERFORMANCE_SOCIAL_CHANNELS,
  parsePerformancePeriod,
  loadSocialPerformance,
  mergeSocialTotals,
} from "@/lib/performance";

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

    const [social, manual] = await Promise.all([
      loadSocialPerformance(period.start, period.end),
      db.performanceManualMetric.findMany({
        where: {
          channel: { in: [...PERFORMANCE_SOCIAL_CHANNELS] },
          periodStart: { lte: period.end },
          periodEnd: { gte: period.start },
        },
        orderBy: { periodEnd: "desc" },
        take: 200,
      }),
    ]);

    const manualTotals: Record<string, Record<string, number>> = {};
    for (const m of manual) {
      if (!manualTotals[m.channel]) manualTotals[m.channel] = {};
      manualTotals[m.channel][m.metricKey] = money(
        (manualTotals[m.channel][m.metricKey] || 0) + Number(m.value)
      );
    }

    const channels = mergeSocialTotals(social, manualTotals);

    return NextResponse.json({
      period: {
        start: period.start.toISOString(),
        end: period.end.toISOString(),
        label: period.label,
      },
      instagram: social.instagram,
      facebook: social.facebook,
      linkedin: social.linkedin,
      tiktok: social.tiktok,
      channels,
      integrations: social.integrations,
      manualOnly: ["QUORA", "THREADS", "TWITTER"],
      csvHint:
        "channel,metricKey,value,periodStart,periodEnd,notes — use for Threads, X, Quora",
      errors: {
        instagram: social.instagram.error || null,
        facebook: social.facebook.error || null,
        linkedin: social.linkedin.error || null,
        tiktok: social.tiktok.error || null,
      },
    });
  } catch (err) {
    console.error("[performance/social]", err);
    return NextResponse.json(
      { error: "Failed to load social performance" },
      { status: 500 }
    );
  }
}
