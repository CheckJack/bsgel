import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin, writeCrmAudit } from "@/lib/crm";

const TYPES = [
  "COMPLAINT",
  "ORDER_ISSUE",
  "DAMAGED_PRODUCT",
  "TECHNICAL",
  "EXCHANGE_RETURN",
  "OTHER",
] as const;
const STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id: personId } = await ctx.params;
  const complaints = await db.crmComplaint.findMany({
    where: { personId },
    orderBy: { openedAt: "desc" },
    include: {
      assignee: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true } },
    },
  });
  return NextResponse.json({ complaints });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;
  const { id: personId } = await ctx.params;

  const person = await db.crmPerson.findUnique({ where: { id: personId } });
  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const subject = String(body.subject || "").trim();
  const description = String(body.description || "").trim();
  if (!subject || !description) {
    return NextResponse.json(
      { error: "subject and description required" },
      { status: 400 }
    );
  }

  const complaint = await db.crmComplaint.create({
    data: {
      personId,
      subject,
      description,
      type: TYPES.includes(body.type) ? body.type : "COMPLAINT",
      status: STATUSES.includes(body.status) ? body.status : "OPEN",
      assigneeId: body.assigneeId || session?.user?.id || null,
      createdById: session?.user?.id || null,
    },
  });

  await db.crmPersonEvent.create({
    data: {
      personId,
      type: "SYSTEM",
      title: "Reclamação aberta",
      body: subject,
      createdById: session?.user?.id || null,
    },
  });

  await writeCrmAudit({
    personId,
    actorId: session?.user?.id,
    action: "CREATE_COMPLAINT",
    entityType: "CrmComplaint",
    entityId: complaint.id,
    summary: subject,
  });

  return NextResponse.json(complaint, { status: 201 });
}
