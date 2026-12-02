import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { money } from "@/lib/financials";
import {
  PERFORMANCE_SOCIAL_CHANNELS,
  loadSalesSnapshot,
  loadExternalPerformance,
  parseConnectedSources,
  parsePerformancePeriod,
  performanceGoalInclude,
  resolveLiveGoalCurrent,
  goalProgressPercent,
  resolveGoalStatus,
} from "@/lib/performance";

export const dynamic = "force-dynamic";

/**
 * Persist auto-resolved currentValue onto goals that have connectedSources.
 * Uses the selected Performance period (default last 30 days).
 */
export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const sp = req.nextUrl.searchParams;
    let bodyPeriod: string | null = null;
    let bodyFrom: string | null = null;
    let bodyTo: string | null = null;
    try {
      const body = await req.json();
      bodyPeriod = body?.period ?? null;
      bodyFrom = body?.from ?? null;
      bodyTo = body?.to ?? null;
    } catch {
      /* empty body ok */
    }

    const period = parsePerformancePeriod({
      period: bodyPeriod || sp.get("period"),
      from: bodyFrom || sp.get("from"),
      to: bodyTo || sp.get("to"),
    });

    const [sales, goals, socialMetrics, external] = await Promise.all([
      loadSalesSnapshot(period.start, period.end),
      db.performanceGoal.findMany({ include: performanceGoalInclude }),
      db.performanceManualMetric.findMany({
        where: {
          channel: { in: [...PERFORMANCE_SOCIAL_CHANNELS] },
          periodStart: { lte: period.end },
          periodEnd: { gte: period.start },
        },
      }),
      loadExternalPerformance(period.start, period.end),
    ]);

    const manualSocial: Record<string, Record<string, number>> = {};
    for (const m of socialMetrics) {
      if (!manualSocial[m.channel]) manualSocial[m.channel] = {};
      manualSocial[m.channel][m.metricKey] = money(
        (manualSocial[m.channel][m.metricKey] || 0) + Number(m.value)
      );
    }

    const autoCtx = {
      productSales: sales.productSales,
      trainingSales: sales.trainingSales,
      netSales: sales.netSales,
      sessions: external.ga4.connected ? external.ga4.sessions : null,
      organicClicks: external.gsc.connected ? external.gsc.clicks : null,
      blogViews: external.blogViews.connected
        ? external.blogViews.totalBlogViews
        : null,
      googleAdsSpend: external.googleAds.connected
        ? external.googleAds.spend
        : null,
      metaAdsSpend: external.metaAds.connected ? external.metaAds.spend : null,
      social: external.social,
      manualSocial,
    };

    const updated: Array<{ id: string; currentValue: number; from: string[] }> =
      [];
    const skipped: string[] = [];

    for (const g of goals) {
      const sources = parseConnectedSources(g.connectedSources);
      const live = resolveLiveGoalCurrent(sources, autoCtx);
      if (!live) {
        skipped.push(g.id);
        continue;
      }
      await db.performanceGoal.update({
        where: { id: g.id },
        data: { currentValue: live.value },
      });
      updated.push({ id: g.id, currentValue: live.value, from: live.from });
    }

    const refreshed = await db.performanceGoal.findMany({
      include: performanceGoalInclude,
      orderBy: [{ endDate: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({
      synced: updated.length,
      skipped: skipped.length,
      updated,
      goals: refreshed.map((g) => {
        const current = Number(g.currentValue);
        const target = Number(g.targetValue);
        const status = resolveGoalStatus({
          current,
          target,
          startDate: g.startDate,
          endDate: g.endDate,
          statusOverride: g.statusOverride,
        });
        return {
          ...g,
          targetValue: target,
          currentValue: current,
          percent: goalProgressPercent(current, target),
          status,
          connectedSources: parseConnectedSources(g.connectedSources),
          currentSource: "manual",
        };
      }),
    });
  } catch (err) {
    console.error("[performance/goals/sync]", err);
    return NextResponse.json(
      { error: "Failed to sync goals from sources" },
      { status: 500 }
    );
  }
}
