import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  requireCrmAdmin,
  isCrmFollowUpType,
  isCrmFollowUpStatus,
  isCrmFollowUpPriority,
} from "@/lib/crm";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;

  const { id: personId } = await ctx.params;
  const person = await db.crmPerson.findUnique({ where: { id: personId } });
  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const description = String(body.description || "").trim();
  if (!description) {
    return NextResponse.json({ error: "description required" }, { status: 400 });
  }
  if (!body.scheduledAt) {
    return NextResponse.json({ error: "scheduledAt required" }, { status: 400 });
  }

  const followUp = await db.crmFollowUp.create({
    data: {
      personId,
      type: isCrmFollowUpType(body.type) ? body.type : "OTHER",
      scheduledAt: new Date(body.scheduledAt),
      description,
      priority: isCrmFollowUpPriority(body.priority) ? body.priority : "NORMAL",
      status: isCrmFollowUpStatus(body.status) ? body.status : "TODO",
      assigneeId: body.assigneeId || session?.user?.id || null,
      createdById: session?.user?.id || null,
    },
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      person: { select: { id: true, fullName: true } },
    },
  });

  await db.crmPersonEvent.create({
    data: {
      personId,
      type: "FOLLOW_UP_CREATED",
      title: "Follow-up criado",
      body: description.slice(0, 500),
      createdById: session?.user?.id || null,
      meta: { followUpId: followUp.id, type: followUp.type },
    },
  });

  return NextResponse.json(followUp, { status: 201 });
}
