import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  CRM_DEAL_STAGES,
  crmDealInclude,
  isCrmDealStage,
  requireCrmAdmin,
} from "@/lib/crm";

export async function GET(req: Request) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const stage = searchParams.get("stage");
  const board = searchParams.get("board") === "1";

  const where: any = {};
  if (stage && isCrmDealStage(stage)) where.stage = stage;
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { notes: { contains: q, mode: "insensitive" } },
    ];
  }

  if (board) {
    const deals = await db.crmDeal.findMany({
      where,
      include: crmDealInclude,
      orderBy: { updatedAt: "desc" },
      take: 500,
    });
    const columns = Object.fromEntries(
      CRM_DEAL_STAGES.map((s) => [s, deals.filter((d) => d.stage === s)])
    );
    return NextResponse.json({ board: true, columns, total: deals.length });
  }

  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10)));

  const [total, deals] = await Promise.all([
    db.crmDeal.count({ where }),
    db.crmDeal.findMany({
      where,
      include: crmDealInclude,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({
    deals,
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
  });
}

export async function POST(req: Request) {
  const { session, error } = await requireCrmAdmin();
  if (error || !session) return error;

  try {
    const body = await req.json();
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const stage = isCrmDealStage(body.stage) ? body.stage : "NEW";
    const value = Number(body.value);
    const deal = await db.crmDeal.create({
      data: {
        title,
        stage,
        value: Number.isFinite(value) ? value : 0,
        currency: body.currency?.trim() || "EUR",
        companyId: body.companyId || null,
        contactId: body.contactId || null,
        leadId: body.leadId || null,
        ownerId: body.ownerId || session.user.id,
        expectedCloseAt: body.expectedCloseAt
          ? new Date(body.expectedCloseAt)
          : null,
        notes: body.notes?.trim() || null,
        closedAt: stage === "WON" || stage === "LOST" ? new Date() : null,
      },
      include: crmDealInclude,
    });

    await db.crmActivity.create({
      data: {
        type: "SYSTEM",
        title: "Deal created",
        body: `Deal “${deal.title}” was created in ${deal.stage}.`,
        dealId: deal.id,
        companyId: deal.companyId,
        contactId: deal.contactId,
        leadId: deal.leadId,
        createdById: session.user.id,
      },
    });

    return NextResponse.json(deal, { status: 201 });
  } catch (err) {
    console.error("CRM create deal:", err);
    return NextResponse.json({ error: "Failed to create deal" }, { status: 500 });
  }
}
