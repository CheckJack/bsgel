import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  crmLeadInclude,
  isCrmLeadStatus,
  requireCrmAdmin,
} from "@/lib/crm";

export async function GET(req: Request) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const status = searchParams.get("status");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10)));

  const where: any = {};
  if (status && isCrmLeadStatus(status)) where.status = status;
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { source: { contains: q, mode: "insensitive" } },
      { notes: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, leads] = await Promise.all([
    db.crmLead.count({ where }),
    db.crmLead.findMany({
      where,
      include: crmLeadInclude,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({
    leads,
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

    const status = isCrmLeadStatus(body.status) ? body.status : "NEW";
    const estimatedValue =
      body.estimatedValue !== undefined && body.estimatedValue !== null && body.estimatedValue !== ""
        ? Number(body.estimatedValue)
        : null;

    const lead = await db.crmLead.create({
      data: {
        title,
        status,
        source: body.source?.trim() || null,
        score: Number.isFinite(Number(body.score)) ? Number(body.score) : 0,
        estimatedValue: estimatedValue !== null && Number.isFinite(estimatedValue) ? estimatedValue : null,
        companyId: body.companyId || null,
        contactId: body.contactId || null,
        ownerId: body.ownerId || session.user.id,
        notes: body.notes?.trim() || null,
      },
      include: crmLeadInclude,
    });

    await db.crmActivity.create({
      data: {
        type: "SYSTEM",
        title: "Lead created",
        body: `Lead “${lead.title}” was created.`,
        leadId: lead.id,
        companyId: lead.companyId,
        contactId: lead.contactId,
        createdById: session.user.id,
      },
    });

    return NextResponse.json(lead, { status: 201 });
  } catch (err) {
    console.error("CRM create lead:", err);
    return NextResponse.json({ error: "Failed to create lead" }, { status: 500 });
  }
}
