import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  PERFORMANCE_METRIC_CHANNELS,
  PERFORMANCE_METRIC_KEYS,
  isPerformanceMetricChannel,
} from "@/lib/performance";
import { money as roundMoney } from "@/lib/financials";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  channel: z.enum(PERFORMANCE_METRIC_CHANNELS),
  metricKey: z.string().trim().min(1).max(64),
  value: z.number().finite(),
  periodStart: z.string().min(1),
  periodEnd: z.string().min(1),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const sp = req.nextUrl.searchParams;
    const channel = sp.get("channel");
    const group = sp.get("group"); // social | ads | all

    const where: Record<string, unknown> = {};
    if (channel && isPerformanceMetricChannel(channel)) {
      where.channel = channel;
    } else if (group === "social") {
      where.channel = {
        in: [
          "INSTAGRAM",
          "FACEBOOK",
          "TIKTOK",
          "LINKEDIN",
          "QUORA",
          "THREADS",
          "TWITTER",
        ],
      };
    } else if (group === "ads") {
      where.channel = { in: ["GOOGLE_ADS", "META_ADS"] };
    }

    const from = sp.get("from");
    const to = sp.get("to");
    if (from && to) {
      const start = new Date(from);
      const end = new Date(to);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        where.periodStart = { lte: end };
        where.periodEnd = { gte: start };
      }
    }

    const metrics = await db.performanceManualMetric.findMany({
      where,
      orderBy: [{ periodEnd: "desc" }, { createdAt: "desc" }],
      take: 200,
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    const totalsByChannel: Record<string, Record<string, number>> = {};
    for (const m of metrics) {
      if (!totalsByChannel[m.channel]) totalsByChannel[m.channel] = {};
      const key = m.metricKey;
      totalsByChannel[m.channel][key] = roundMoney(
        (totalsByChannel[m.channel][key] || 0) + Number(m.value)
      );
    }

    return NextResponse.json({
      metrics: metrics.map((m) => ({
        ...m,
        value: Number(m.value),
      })),
      totalsByChannel,
      channels: PERFORMANCE_METRIC_CHANNELS,
      metricKeys: PERFORMANCE_METRIC_KEYS,
    });
  } catch (err) {
    console.error("[performance/metrics GET]", err);
    return NextResponse.json(
      { error: "Failed to load metrics" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error) return error;

  try {
    const body = createSchema.parse(await req.json());
    const periodStart = new Date(body.periodStart);
    const periodEnd = new Date(body.periodEnd);
    if (
      Number.isNaN(periodStart.getTime()) ||
      Number.isNaN(periodEnd.getTime())
    ) {
      return NextResponse.json({ error: "Invalid dates" }, { status: 400 });
    }
    if (periodEnd < periodStart) {
      return NextResponse.json(
        { error: "Period end must be on or after start" },
        { status: 400 }
      );
    }

    const created = await db.performanceManualMetric.create({
      data: {
        channel: body.channel,
        metricKey: body.metricKey,
        value: body.value,
        periodStart,
        periodEnd,
        notes: body.notes || null,
        createdById: session!.user!.id,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json(
      { ...created, value: Number(created.value) },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid input", details: err.flatten() },
        { status: 400 }
      );
    }
    console.error("[performance/metrics POST]", err);
    return NextResponse.json(
      { error: "Failed to create metric" },
      { status: 500 }
    );
  }
}
