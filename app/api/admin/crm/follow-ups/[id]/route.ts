import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  requireCrmAdmin,
  isCrmFollowUpType,
  isCrmFollowUpStatus,
  isCrmFollowUpPriority,
} from "@/lib/crm";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;

  const { id } = await ctx.params;
  const existing = await db.crmFollowUp.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.type !== undefined && isCrmFollowUpType(body.type)) data.type = body.type;
  if (body.scheduledAt !== undefined) data.scheduledAt = new Date(body.scheduledAt);
  if (body.description !== undefined)
    data.description = String(body.description).trim();
  if (body.priority !== undefined && isCrmFollowUpPriority(body.priority))
    data.priority = body.priority;
  if (body.assigneeId !== undefined) data.assigneeId = body.assigneeId || null;

  if (body.status !== undefined && isCrmFollowUpStatus(body.status)) {
    data.status = body.status;
    if (body.status === "DONE" && !existing.completedAt) {
      data.completedAt = new Date();
    }
    if (body.status !== "DONE") {
      data.completedAt = null;
    }
  }

  const followUp = await db.crmFollowUp.update({
    where: { id },
    data,
    include: {
      person: { select: { id: true, fullName: true } },
      assignee: { select: { id: true, name: true, email: true } },
    },
  });

  if (body.status === "DONE" && existing.status !== "DONE") {
    await db.crmPersonEvent.create({
      data: {
        personId: existing.personId,
        type: "FOLLOW_UP_DONE",
        title: "Follow-up concluído",
        body: existing.description.slice(0, 500),
        createdById: session?.user?.id || null,
        meta: { followUpId: id },
      },
    });
  }

  return NextResponse.json(followUp);
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { id } = await ctx.params;
  try {
    await db.crmFollowUp.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
