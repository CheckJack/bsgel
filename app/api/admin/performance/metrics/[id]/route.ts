import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  PERFORMANCE_METRIC_CHANNELS,
  isPerformanceMetricChannel,
} from "@/lib/performance";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  channel: z.enum(PERFORMANCE_METRIC_CHANNELS).optional(),
  metricKey: z.string().trim().min(1).max(64).optional(),
  value: z.number().finite().optional(),
  periodStart: z.string().optional(),
  periodEnd: z.string().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const { id } = await params;
    const existing = await db.performanceManualMetric.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = patchSchema.parse(await req.json());
    const data: Record<string, unknown> = {};
    if (body.channel !== undefined && isPerformanceMetricChannel(body.channel)) {
      data.channel = body.channel;
    }
    if (body.metricKey !== undefined) data.metricKey = body.metricKey;
    if (body.value !== undefined) data.value = body.value;
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.periodStart) {
      const d = new Date(body.periodStart);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid start" }, { status: 400 });
      }
      data.periodStart = d;
    }
    if (body.periodEnd) {
      const d = new Date(body.periodEnd);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid end" }, { status: 400 });
      }
      data.periodEnd = d;
    }

    const updated = await db.performanceManualMetric.update({
      where: { id },
      data,
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ ...updated, value: Number(updated.value) });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    console.error("[performance/metrics PATCH]", err);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const { id } = await params;
    await db.performanceManualMetric.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[performance/metrics DELETE]", err);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
