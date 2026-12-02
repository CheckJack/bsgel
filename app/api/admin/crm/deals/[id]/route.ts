import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  crmDealInclude,
  isCrmDealStage,
  requireCrmAdmin,
} from "@/lib/crm";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await params;

  const deal = await db.crmDeal.findUnique({
    where: { id },
    include: {
      ...crmDealInclude,
      activities: { orderBy: { createdAt: "desc" }, take: 40 },
    },
  });

  if (!deal) {
    return NextResponse.json({ error: "Deal not found" }, { status: 404 });
  }
  return NextResponse.json(deal);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireCrmAdmin();
  if (error || !session) return error;
  const { id } = await params;

  try {
    const existing = await db.crmDeal.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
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
    if (body.stage !== undefined) {
      if (!isCrmDealStage(body.stage)) {
        return NextResponse.json({ error: "Invalid stage" }, { status: 400 });
      }
      data.stage = body.stage;
      if (body.stage === "WON" || body.stage === "LOST") {
        data.closedAt = existing.closedAt || new Date();
      } else if (existing.stage === "WON" || existing.stage === "LOST") {
        data.closedAt = null;
      }
    }
    if (body.value !== undefined) {
      const value = Number(body.value);
      data.value = Number.isFinite(value) ? value : 0;
    }
    if (body.currency !== undefined) data.currency = body.currency?.trim() || "EUR";
    if (body.notes !== undefined) data.notes = body.notes?.trim() || null;
    if (body.companyId !== undefined) data.companyId = body.companyId || null;
    if (body.contactId !== undefined) data.contactId = body.contactId || null;
    if (body.leadId !== undefined) data.leadId = body.leadId || null;
    if (body.ownerId !== undefined) data.ownerId = body.ownerId || null;
    if (body.expectedCloseAt !== undefined) {
      data.expectedCloseAt = body.expectedCloseAt
        ? new Date(body.expectedCloseAt)
        : null;
    }

    const deal = await db.crmDeal.update({
      where: { id },
      data,
      include: crmDealInclude,
    });

    if (body.stage && body.stage !== existing.stage) {
      await db.crmActivity.create({
        data: {
          type: "SYSTEM",
          title: "Deal stage changed",
          body: `Deal stage: ${existing.stage} → ${body.stage}`,
          dealId: deal.id,
          companyId: deal.companyId,
          contactId: deal.contactId,
          leadId: deal.leadId,
          createdById: session.user.id,
        },
      });
    }

    return NextResponse.json(deal);
  } catch (err) {
    console.error("CRM update deal:", err);
    return NextResponse.json({ error: "Failed to update deal" }, { status: 500 });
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
    await db.crmDeal.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Deal not found" }, { status: 404 });
  }
}
