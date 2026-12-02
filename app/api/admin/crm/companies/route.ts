import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  crmCompanyInclude,
  isCrmCompanyType,
  requireCrmAdmin,
} from "@/lib/crm";

export async function GET(req: Request) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const type = searchParams.get("type");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10)));

  const where: any = {};
  if (type && isCrmCompanyType(type)) where.type = type;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { legalName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { city: { contains: q, mode: "insensitive" } },
      { vatNumber: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, companies] = await Promise.all([
    db.crmCompany.count({ where }),
    db.crmCompany.findMany({
      where,
      include: crmCompanyInclude,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({
    companies,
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
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const type = isCrmCompanyType(body.type) ? body.type : "SALON";

    const company = await db.crmCompany.create({
      data: {
        name,
        legalName: body.legalName?.trim() || null,
        email: body.email?.trim() || null,
        phone: body.phone?.trim() || null,
        website: body.website?.trim() || null,
        vatNumber: body.vatNumber?.trim() || null,
        address: body.address?.trim() || null,
        city: body.city?.trim() || null,
        postalCode: body.postalCode?.trim() || null,
        country: body.country?.trim() || "PT",
        type,
        isBioDiamond: Boolean(body.isBioDiamond),
        ownerId: body.ownerId || session.user.id,
        salonId: body.salonId || null,
        notes: body.notes?.trim() || null,
      },
      include: crmCompanyInclude,
    });

    await db.crmActivity.create({
      data: {
        type: "SYSTEM",
        title: "Company created",
        body: `Company “${company.name}” was created.`,
        companyId: company.id,
        createdById: session.user.id,
      },
    });

    return NextResponse.json(company, { status: 201 });
  } catch (err) {
    console.error("CRM create company:", err);
    return NextResponse.json({ error: "Failed to create company" }, { status: 500 });
  }
}
