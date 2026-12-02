import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { money } from "@/lib/financials";
import {
  PERFORMANCE_GOAL_CATEGORIES,
  PERFORMANCE_GOAL_STATUSES,
  PERFORMANCE_UNITS,
  PERFORMANCE_SOCIAL_CHANNELS,
  goalProgressPercent,
  isPerformanceGoalCategory,
  isPerformanceGoalStatus,
  parseConnectedSources,
  parsePerformancePeriod,
  performanceGoalInclude,
  resolveGoalStatus,
  resolveLiveGoalCurrent,
  loadSalesSnapshot,
  loadExternalPerformance,
  type GoalAutoContext,
} from "@/lib/performance";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.enum(PERFORMANCE_GOAL_CATEGORIES),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  ownerId: z.string().trim().nullable().optional(),
  targetValue: z.number().finite().positive(),
  currentValue: z.number().finite().min(0).optional(),
  unit: z.enum(PERFORMANCE_UNITS).optional(),
  connectedSources: z.array(z.string()).optional(),
  statusOverride: z.enum(PERFORMANCE_GOAL_STATUSES).nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
});

function serializeGoal(g: any, autoCtx?: GoalAutoContext | null) {
  const stored = Number(g.currentValue);
  const target = Number(g.targetValue);
  const sources = parseConnectedSources(g.connectedSources);
  const live = autoCtx ? resolveLiveGoalCurrent(sources, autoCtx) : null;
  const current = live ? live.value : stored;
  const status = resolveGoalStatus({
    current,
    target,
    startDate: new Date(g.startDate),
    endDate: new Date(g.endDate),
    statusOverride: g.statusOverride,
  });
  return {
    ...g,
    targetValue: target,
    currentValue: current,
    storedCurrentValue: stored,
    currentSource: live ? "auto" : "manual",
    autoFrom: live?.from || [],
    percent: goalProgressPercent(current, target),
    status,
    connectedSources: sources,
  };
}

async function buildAutoContext(
  start: Date,
  end: Date
): Promise<GoalAutoContext> {
  const [sales, socialMetrics, external] = await Promise.all([
    loadSalesSnapshot(start, end),
    db.performanceManualMetric.findMany({
      where: {
        channel: { in: [...PERFORMANCE_SOCIAL_CHANNELS] },
        periodStart: { lte: end },
        periodEnd: { gte: start },
      },
    }),
    loadExternalPerformance(start, end),
  ]);

  const manualSocial: Record<string, Record<string, number>> = {};
  for (const m of socialMetrics) {
    if (!manualSocial[m.channel]) manualSocial[m.channel] = {};
    manualSocial[m.channel][m.metricKey] = money(
      (manualSocial[m.channel][m.metricKey] || 0) + Number(m.value)
    );
  }

  return {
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
}

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const category = req.nextUrl.searchParams.get("category");
    const where =
      category && isPerformanceGoalCategory(category) ? { category } : {};

    const period = parsePerformancePeriod({
      period: req.nextUrl.searchParams.get("period") || "30",
      from: req.nextUrl.searchParams.get("from"),
      to: req.nextUrl.searchParams.get("to"),
    });

    const [goals, admins, autoCtx] = await Promise.all([
      db.performanceGoal.findMany({
        where,
        include: performanceGoalInclude,
        orderBy: [{ endDate: "asc" }, { createdAt: "desc" }],
      }),
      db.user.findMany({
        where: { role: "ADMIN", isActive: true },
        select: { id: true, name: true, email: true },
        orderBy: { name: "asc" },
      }),
      buildAutoContext(period.start, period.end),
    ]);

    return NextResponse.json({
      goals: goals.map((g) => serializeGoal(g, autoCtx)),
      admins,
      categories: PERFORMANCE_GOAL_CATEGORIES,
      statuses: PERFORMANCE_GOAL_STATUSES,
      units: PERFORMANCE_UNITS,
    });
  } catch (err) {
    console.error("[performance/goals GET]", err);
    return NextResponse.json({ error: "Failed to load goals" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error) return error;

  try {
    const body = createSchema.parse(await req.json());
    const startDate = new Date(body.startDate);
    const endDate = new Date(body.endDate);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return NextResponse.json({ error: "Invalid dates" }, { status: 400 });
    }
    if (endDate < startDate) {
      return NextResponse.json(
        { error: "End date must be on or after start date" },
        { status: 400 }
      );
    }

    if (body.ownerId) {
      const owner = await db.user.findFirst({
        where: { id: body.ownerId, role: "ADMIN", isActive: true },
        select: { id: true },
      });
      if (!owner) {
        return NextResponse.json({ error: "Owner not found" }, { status: 400 });
      }
    }

    const created = await db.performanceGoal.create({
      data: {
        name: body.name,
        category: body.category,
        startDate,
        endDate,
        ownerId: body.ownerId || null,
        targetValue: body.targetValue,
        currentValue: body.currentValue ?? 0,
        unit: body.unit || "EUR",
        connectedSources: body.connectedSources || [],
        statusOverride:
          body.statusOverride && isPerformanceGoalStatus(body.statusOverride)
            ? body.statusOverride
            : null,
        notes: body.notes || null,
        createdById: session!.user!.id,
      },
      include: performanceGoalInclude,
    });

    return NextResponse.json(serializeGoal(created), { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid input", details: err.flatten() },
        { status: 400 }
      );
    }
    console.error("[performance/goals POST]", err);
    return NextResponse.json({ error: "Failed to create goal" }, { status: 500 });
  }
}
