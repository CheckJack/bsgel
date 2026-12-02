import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  PERFORMANCE_GOAL_CATEGORIES,
  PERFORMANCE_GOAL_STATUSES,
  PERFORMANCE_UNITS,
  goalProgressPercent,
  isPerformanceGoalStatus,
  parseConnectedSources,
  performanceGoalInclude,
  resolveGoalStatus,
} from "@/lib/performance";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  category: z.enum(PERFORMANCE_GOAL_CATEGORIES).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  ownerId: z.string().trim().nullable().optional(),
  targetValue: z.number().finite().positive().optional(),
  currentValue: z.number().finite().min(0).optional(),
  unit: z.enum(PERFORMANCE_UNITS).optional(),
  connectedSources: z.array(z.string()).optional(),
  statusOverride: z.enum(PERFORMANCE_GOAL_STATUSES).nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
});

function serializeGoal(g: any) {
  const current = Number(g.currentValue);
  const target = Number(g.targetValue);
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
    percent: goalProgressPercent(current, target),
    status,
    connectedSources: parseConnectedSources(g.connectedSources),
  };
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const { id } = await params;
    const existing = await db.performanceGoal.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = patchSchema.parse(await req.json());
    const data: Record<string, unknown> = {};

    if (body.name !== undefined) data.name = body.name;
    if (body.category !== undefined) data.category = body.category;
    if (body.unit !== undefined) data.unit = body.unit;
    if (body.targetValue !== undefined) data.targetValue = body.targetValue;
    if (body.currentValue !== undefined) data.currentValue = body.currentValue;
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.connectedSources !== undefined) {
      data.connectedSources = body.connectedSources;
    }
    if (body.statusOverride !== undefined) {
      data.statusOverride =
        body.statusOverride && isPerformanceGoalStatus(body.statusOverride)
          ? body.statusOverride
          : null;
    }
    if (body.ownerId !== undefined) {
      if (body.ownerId) {
        const owner = await db.user.findFirst({
          where: { id: body.ownerId, role: "ADMIN", isActive: true },
          select: { id: true },
        });
        if (!owner) {
          return NextResponse.json({ error: "Owner not found" }, { status: 400 });
        }
      }
      data.ownerId = body.ownerId;
    }
    if (body.startDate) {
      const d = new Date(body.startDate);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid start date" }, { status: 400 });
      }
      data.startDate = d;
    }
    if (body.endDate) {
      const d = new Date(body.endDate);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid end date" }, { status: 400 });
      }
      data.endDate = d;
    }

    const start =
      (data.startDate as Date | undefined) || existing.startDate;
    const end = (data.endDate as Date | undefined) || existing.endDate;
    if (end < start) {
      return NextResponse.json(
        { error: "End date must be on or after start date" },
        { status: 400 }
      );
    }

    const updated = await db.performanceGoal.update({
      where: { id },
      data,
      include: performanceGoalInclude,
    });

    return NextResponse.json(serializeGoal(updated));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid input", details: err.flatten() },
        { status: 400 }
      );
    }
    console.error("[performance/goals PATCH]", err);
    return NextResponse.json({ error: "Failed to update goal" }, { status: 500 });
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
    await db.performanceGoal.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[performance/goals DELETE]", err);
    return NextResponse.json({ error: "Failed to delete goal" }, { status: 500 });
  }
}
