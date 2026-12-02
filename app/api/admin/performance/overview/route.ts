import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { money } from "@/lib/financials";
import {
  PERFORMANCE_ADS_CHANNELS,
  PERFORMANCE_SOCIAL_CHANNELS,
  loadSalesSnapshot,
  loadExternalPerformance,
  parseConnectedSources,
  parsePerformancePeriod,
  previousPeriodBounds,
  resolveGoalStatus,
  goalProgressPercent,
  trendPct,
  performanceGoalInclude,
  resolveLiveGoalCurrent,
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
    const prev = previousPeriodBounds(period.start, period.end);

    const [
      sales,
      prevSales,
      goals,
      adMetrics,
      socialMetrics,
      blogCount,
      external,
    ] = await Promise.all([
      loadSalesSnapshot(period.start, period.end),
      loadSalesSnapshot(prev.start, prev.end),
      db.performanceGoal.findMany({
        include: performanceGoalInclude,
        orderBy: { endDate: "asc" },
        take: 12,
      }),
      db.performanceManualMetric.findMany({
        where: {
          channel: { in: [...PERFORMANCE_ADS_CHANNELS] },
          periodStart: { lte: period.end },
          periodEnd: { gte: period.start },
        },
      }),
      db.performanceManualMetric.findMany({
        where: {
          channel: { in: [...PERFORMANCE_SOCIAL_CHANNELS] },
          periodStart: { lte: period.end },
          periodEnd: { gte: period.start },
        },
      }),
      db.blog.count({ where: { status: "PUBLISHED" } }),
      loadExternalPerformance(period.start, period.end),
    ]);

    let manualAdSpend = 0;
    for (const m of adMetrics) {
      if (m.metricKey === "spend") manualAdSpend += Number(m.value);
    }

    const adSpend =
      external.apiAdSpend > 0 ? external.apiAdSpend : money(manualAdSpend);

    const sessions = external.ga4.connected ? external.ga4.sessions : null;
    const conversionRate =
      sessions != null && sessions > 0
        ? money((sales.paidOrderCount / sessions) * 100)
        : null;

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
      sessions,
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

    const goalCards = goals.map((g) => {
      const stored = Number(g.currentValue);
      const target = Number(g.targetValue);
      const sources = parseConnectedSources(g.connectedSources);
      const live = resolveLiveGoalCurrent(sources, autoCtx);
      const current = live ? live.value : stored;
      const status = resolveGoalStatus({
        current,
        target,
        startDate: g.startDate,
        endDate: g.endDate,
        statusOverride: g.statusOverride,
      });
      return {
        id: g.id,
        name: g.name,
        category: g.category,
        startDate: g.startDate,
        endDate: g.endDate,
        targetValue: target,
        currentValue: current,
        storedCurrentValue: stored,
        currentSource: live ? "auto" : "manual",
        autoFrom: live?.from || [],
        unit: g.unit,
        percent: goalProgressPercent(current, target),
        status,
        owner: g.owner,
        connectedSources: sources,
      };
    });

    const onTrack = goalCards.filter(
      (g) => g.status === "ON_TRACK" || g.status === "COMPLETED"
    ).length;

    return NextResponse.json({
      period: {
        start: period.start.toISOString(),
        end: period.end.toISOString(),
        label: period.label,
      },
      kpis: {
        productSales: sales.productSales,
        trainingSales: sales.trainingSales,
        netSales: sales.netSales,
        paymentsReceived: sales.paymentsReceived,
        aov: sales.aov,
        saleOrderCount: sales.saleOrderCount,
        paidOrderCount: sales.paidOrderCount,
        conversionRate,
        websiteVisits: external.ga4.connected ? external.ga4.sessions : null,
        websiteUsers: external.ga4.connected ? external.ga4.users : null,
        pageViews: external.ga4.connected ? external.ga4.pageViews : null,
        organicClicks: external.gsc.connected ? external.gsc.clicks : null,
        adSpend,
        adSpendSource:
          external.apiAdSpend > 0
            ? "api"
            : manualAdSpend > 0
              ? "manual"
              : "none",
        publishedBlogs: blogCount,
        blogViews: external.blogViews.connected
          ? external.blogViews.totalBlogViews
          : null,
        goalsOnTrack: onTrack,
        goalsTotal: goalCards.length,
        trends: {
          productSales: trendPct(sales.productSales, prevSales.productSales),
          trainingSales: trendPct(sales.trainingSales, prevSales.trainingSales),
          netSales: trendPct(sales.netSales, prevSales.netSales),
          paymentsReceived: trendPct(
            sales.paymentsReceived,
            prevSales.paymentsReceived
          ),
        },
      },
      goals: goalCards,
      socialMetricCount: socialMetrics.length,
      adMetricCount: adMetrics.length,
      integrations: external.integrations,
      timeSeries: sales.timeSeries,
      trafficTimeSeries: external.ga4.timeSeries,
      errors: {
        ga4: external.ga4.error || null,
        gsc: external.gsc.error || null,
        googleAds: external.googleAds.error || null,
        metaAds: external.metaAds.error || null,
        blogViews: external.blogViews.error || null,
        instagram: external.social.instagram.error || null,
        facebook: external.social.facebook.error || null,
        linkedin: external.social.linkedin.error || null,
        tiktok: external.social.tiktok.error || null,
      },
    });
  } catch (err) {
    console.error("[performance/overview]", err);
    return NextResponse.json(
      { error: "Failed to load performance overview" },
      { status: 500 }
    );
  }
}
