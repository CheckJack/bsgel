import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  crmLeadInclude,
  isCrmLeadStatus,
  requireCrmAdmin,
} from "@/lib/crm";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await params;

  const lead = await db.crmLead.findUnique({
    where: { id },
    include: {
      ...crmLeadInclude,
      deals: { orderBy: { updatedAt: "desc" } },
      activities: { orderBy: { createdAt: "desc" }, take: 40 },
    },
  });

  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }
  return NextResponse.json(lead);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireCrmAdmin();
  if (error || !session) return error;
  const { id } = await params;

  try {
    const existing = await db.crmLead.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const body = await req.json();
    const data: any = {};
    if (body.title !== undefined) {
      const title = String(body.title || "").trim();
      if (!title) {
        return NextResponse.json({ error: "Title is required" }, { status: 400 });
      }
      data.title = title;
    }
    if (body.status !== undefined) {
      if (!isCrmLeadStatus(body.status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      data.status = body.status;
      if (body.status === "CONVERTED" && !existing.convertedAt) {
        data.convertedAt = new Date();
      }
    }
    if (body.source !== undefined) data.source = body.source?.trim() || null;
    if (body.notes !== undefined) data.notes = body.notes?.trim() || null;
    if (body.score !== undefined) data.score = Number(body.score) || 0;
    if (body.estimatedValue !== undefined) {
      const v = body.estimatedValue === "" || body.estimatedValue == null
        ? null
        : Number(body.estimatedValue);
      data.estimatedValue = v !== null && Number.isFinite(v) ? v : null;
    }
    if (body.companyId !== undefined) data.companyId = body.companyId || null;
    if (body.contactId !== undefined) data.contactId = body.contactId || null;
    if (body.ownerId !== undefined) data.ownerId = body.ownerId || null;

    const lead = await db.crmLead.update({
      where: { id },
      data,
      include: crmLeadInclude,
    });

    if (body.status && body.status !== existing.status) {
      await db.crmActivity.create({
        data: {
          type: "SYSTEM",
          title: "Lead status changed",
          body: `Lead status: ${existing.status} → ${body.status}`,
          leadId: lead.id,
          companyId: lead.companyId,
          contactId: lead.contactId,
          createdById: session.user.id,
        },
      });
    }

    return NextResponse.json(lead);
  } catch (err) {
    console.error("CRM update lead:", err);
    return NextResponse.json({ error: "Failed to update lead" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await params;
  try {
    await db.crmLead.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }
}
