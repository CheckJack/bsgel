import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  crmActivityInclude,
  crmCompanyInclude,
  isCrmCompanyType,
  requireCrmAdmin,
} from "@/lib/crm";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await params;

  const company = await db.crmCompany.findUnique({
    where: { id },
    include: {
      ...crmCompanyInclude,
      contacts: {
        orderBy: [{ isPrimary: "desc" }, { firstName: "asc" }],
        include: {
          user: { select: { id: true, email: true, name: true } },
        },
      },
      leads: {
        orderBy: { updatedAt: "desc" },
        take: 20,
      },
      deals: {
        orderBy: { updatedAt: "desc" },
        take: 20,
      },
      activities: {
        orderBy: { createdAt: "desc" },
        take: 40,
        include: crmActivityInclude,
      },
    },
  });

  if (!company) {
    return NextResponse.json({ error: "Company not found" }, { status: 404 });
  }

  return NextResponse.json(company);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireCrmAdmin();
  if (error || !session) return error;
  const { id } = await params;

  try {
    const existing = await db.crmCompany.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const body = await req.json();
    const data: any = {};
    if (body.name !== undefined) {
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json({ error: "Name is required" }, { status: 400 });
      }
      data.name = name;
    }
    for (const key of [
      "legalName",
      "email",
      "phone",
      "website",
      "vatNumber",
      "address",
      "city",
      "postalCode",
      "country",
      "notes",
    ] as const) {
      if (body[key] !== undefined) {
        data[key] = body[key] ? String(body[key]).trim() : null;
      }
    }
    if (body.type !== undefined) {
      if (!isCrmCompanyType(body.type)) {
        return NextResponse.json({ error: "Invalid type" }, { status: 400 });
      }
      data.type = body.type;
    }
    if (body.isBioDiamond !== undefined) data.isBioDiamond = Boolean(body.isBioDiamond);
    if (body.ownerId !== undefined) data.ownerId = body.ownerId || null;
    if (body.salonId !== undefined) data.salonId = body.salonId || null;

    const company = await db.crmCompany.update({
      where: { id },
      data,
      include: crmCompanyInclude,
    });

    return NextResponse.json(company);
  } catch (err) {
    console.error("CRM update company:", err);
    return NextResponse.json({ error: "Failed to update company" }, { status: 500 });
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
    await db.crmCompany.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Company not found" }, { status: 404 });
  }
}
