import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin, writeCrmAudit } from "@/lib/crm";

const STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;
const TYPES = [
  "COMPLAINT",
  "ORDER_ISSUE",
  "DAMAGED_PRODUCT",
  "TECHNICAL",
  "EXCHANGE_RETURN",
  "OTHER",
] as const;

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await ctx.params;

  const existing = await db.crmComplaint.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.subject !== undefined) data.subject = String(body.subject).trim();
  if (body.description !== undefined)
    data.description = String(body.description).trim();
  if (body.resolution !== undefined)
    data.resolution = body.resolution ? String(body.resolution).trim() : null;
  if (body.type !== undefined && TYPES.includes(body.type)) data.type = body.type;
  if (body.status !== undefined && STATUSES.includes(body.status)) {
    data.status = body.status;
    if (
      (body.status === "RESOLVED" || body.status === "CLOSED") &&
      !existing.resolvedAt
    ) {
      data.resolvedAt = new Date();
    }
  }
  if (body.assigneeId !== undefined) data.assigneeId = body.assigneeId || null;

  const complaint = await db.crmComplaint.update({ where: { id }, data });

  await writeCrmAudit({
    personId: existing.personId,
    actorId: session?.user?.id,
    action: "UPDATE_COMPLAINT",
    entityType: "CrmComplaint",
    entityId: id,
    summary: `${existing.status} → ${complaint.status}`,
    before: { status: existing.status },
    after: { status: complaint.status },
  });

  return NextResponse.json(complaint);
}
