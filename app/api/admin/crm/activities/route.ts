import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  crmActivityInclude,
  isCrmActivityType,
  requireCrmAdmin,
} from "@/lib/crm";

export async function GET(req: Request) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const companyId = searchParams.get("companyId");
  const contactId = searchParams.get("contactId");
  const leadId = searchParams.get("leadId");
  const dealId = searchParams.get("dealId");
  const type = searchParams.get("type");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "40", 10)));

  const where: any = {};
  if (companyId) where.companyId = companyId;
  if (contactId) where.contactId = contactId;
  if (leadId) where.leadId = leadId;
  if (dealId) where.dealId = dealId;
  if (type && isCrmActivityType(type)) where.type = type;

  const [total, activities] = await Promise.all([
    db.crmActivity.count({ where }),
    db.crmActivity.findMany({
      where,
      include: crmActivityInclude,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({
    activities,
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
    const bodyText = String(body.body || "").trim();
    if (!bodyText) {
      return NextResponse.json({ error: "Activity body is required" }, { status: 400 });
    }
    if (!body.companyId && !body.contactId && !body.leadId && !body.dealId) {
      return NextResponse.json(
        { error: "Link activity to a company, contact, lead, or deal" },
        { status: 400 }
      );
    }

    const type = isCrmActivityType(body.type) ? body.type : "NOTE";

    const activity = await db.crmActivity.create({
      data: {
        type,
        title: body.title?.trim() || null,
        body: bodyText,
        companyId: body.companyId || null,
        contactId: body.contactId || null,
        leadId: body.leadId || null,
        dealId: body.dealId || null,
        createdById: session.user.id,
        dueAt: body.dueAt ? new Date(body.dueAt) : null,
      },
      include: crmActivityInclude,
    });

    return NextResponse.json(activity, { status: 201 });
  } catch (err) {
    console.error("CRM create activity:", err);
    return NextResponse.json({ error: "Failed to create activity" }, { status: 500 });
  }
}
