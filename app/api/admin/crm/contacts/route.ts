import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  crmContactInclude,
  requireCrmAdmin,
} from "@/lib/crm";

export async function GET(req: Request) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const companyId = searchParams.get("companyId");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10)));

  const where: any = {};
  if (companyId) where.companyId = companyId;
  if (q) {
    where.OR = [
      { firstName: { contains: q, mode: "insensitive" } },
      { lastName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
      { jobTitle: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, contacts] = await Promise.all([
    db.crmContact.count({ where }),
    db.crmContact.findMany({
      where,
      include: crmContactInclude,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({
    contacts,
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
    const firstName = String(body.firstName || "").trim();
    if (!firstName) {
      return NextResponse.json({ error: "First name is required" }, { status: 400 });
    }

    if (body.userId) {
      const taken = await db.crmContact.findUnique({ where: { userId: body.userId } });
      if (taken) {
        return NextResponse.json(
          { error: "This user is already linked to a CRM contact" },
          { status: 409 }
        );
      }
    }

    const contact = await db.crmContact.create({
      data: {
        firstName,
        lastName: body.lastName?.trim() || null,
        email: body.email?.trim() || null,
        phone: body.phone?.trim() || null,
        jobTitle: body.jobTitle?.trim() || null,
        companyId: body.companyId || null,
        userId: body.userId || null,
        ownerId: body.ownerId || session.user.id,
        isPrimary: Boolean(body.isPrimary),
        notes: body.notes?.trim() || null,
      },
      include: crmContactInclude,
    });

    await db.crmActivity.create({
      data: {
        type: "SYSTEM",
        title: "Contact created",
        body: `Contact “${contact.firstName}${contact.lastName ? ` ${contact.lastName}` : ""}” was created.`,
        contactId: contact.id,
        companyId: contact.companyId,
        createdById: session.user.id,
      },
    });

    return NextResponse.json(contact, { status: 201 });
  } catch (err) {
    console.error("CRM create contact:", err);
    return NextResponse.json({ error: "Failed to create contact" }, { status: 500 });
  }
}
