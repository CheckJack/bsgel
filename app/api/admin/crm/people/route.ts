import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  requireCrmAdmin,
  crmPersonInclude,
  isCrmClientType,
  isCrmCommercialStatus,
  isCrmLeadStage,
  isCrmPersonOrigin,
  isCrmCommercialPotential,
  districtFromPostalCode,
  CRM_LEAD_COMMERCIAL_STATUSES,
} from "@/lib/crm";
import type { Prisma } from "@prisma/client";

export async function GET(req: NextRequest) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim();
  const clientType = sp.get("clientType");
  const commercialStatus = sp.get("commercialStatus");
  const leadStage = sp.get("leadStage");
  const tagId = sp.get("tagId");
  const leadsOnly = sp.get("leadsOnly") === "1";
  const page = Math.max(1, Number(sp.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || 25)));
  const skip = (page - 1) * limit;

  const where: Prisma.CrmPersonWhereInput = {};

  if (leadsOnly) {
    where.commercialStatus = {
      in: [...CRM_LEAD_COMMERCIAL_STATUSES],
    };
  }
  if (clientType && isCrmClientType(clientType)) {
    where.clientType = clientType;
  }
  if (commercialStatus && isCrmCommercialStatus(commercialStatus)) {
    where.commercialStatus = commercialStatus;
  }
  if (leadStage && isCrmLeadStage(leadStage)) {
    where.leadStage = leadStage;
  }
  if (tagId) {
    where.tags = { some: { tagId } };
  }
  if (q) {
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
      { mobile: { contains: q, mode: "insensitive" } },
      { city: { contains: q, mode: "insensitive" } },
      { companyName: { contains: q, mode: "insensitive" } },
      { district: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, people] = await Promise.all([
    db.crmPerson.count({ where }),
    db.crmPerson.findMany({
      where,
      include: crmPersonInclude,
      orderBy: { updatedAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  return NextResponse.json({ people, total, page, limit });
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const fullName = String(body.fullName || "").trim();
    if (!fullName) {
      return NextResponse.json({ error: "fullName required" }, { status: 400 });
    }

    const email = body.email ? String(body.email).trim().toLowerCase() : null;
    const phone = body.phone ? String(body.phone).trim() : null;
    const postalCode = body.postalCode ? String(body.postalCode).trim() : null;

    if (email) {
      const dup = await db.crmPerson.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      });
      if (dup) {
        return NextResponse.json(
          { error: "A person with this email already exists", personId: dup.id },
          { status: 409 }
        );
      }
    }

    const commercialStatus = isCrmCommercialStatus(body.commercialStatus)
      ? body.commercialStatus
      : "POTENTIAL";
    const leadStage = isCrmLeadStage(body.leadStage)
      ? body.leadStage
      : commercialStatus === "POTENTIAL" || commercialStatus === "NURTURING"
        ? "NEW_LEAD"
        : null;

    const person = await db.crmPerson.create({
      data: {
        fullName,
        companyName: body.companyName ? String(body.companyName).trim() : null,
        vatNumber: body.vatNumber ? String(body.vatNumber).trim() : null,
        email,
        phone,
        mobile: body.mobile ? String(body.mobile).trim() : null,
        address: body.address ? String(body.address).trim() : null,
        postalCode,
        city: body.city ? String(body.city).trim() : null,
        district:
          (body.district ? String(body.district).trim() : null) ||
          districtFromPostalCode(postalCode),
        country: body.country ? String(body.country).trim() : "PT",
        birthDate: body.birthDate ? new Date(body.birthDate) : null,
        origin: isCrmPersonOrigin(body.origin) ? body.origin : null,
        clientType: isCrmClientType(body.clientType)
          ? body.clientType
          : "PROFESSIONAL",
        commercialStatus,
        leadStage,
        commercialPotential: isCrmCommercialPotential(body.commercialPotential)
          ? body.commercialPotential
          : null,
        ownerId: body.ownerId || session?.user?.id || null,
        userId: body.userId || null,
      },
      include: crmPersonInclude,
    });

    await db.crmPersonEvent.create({
      data: {
        personId: person.id,
        type: "SYSTEM",
        title: "Ficha criada",
        body: "Ficha CRM criada manualmente.",
        createdById: session?.user?.id || null,
      },
    });

    return NextResponse.json(person, { status: 201 });
  } catch (e) {
    console.error("crm people POST", e);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
