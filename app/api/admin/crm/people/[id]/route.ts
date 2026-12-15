import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  requireCrmAdmin,
  crmPersonInclude,
  getPersonCommerceStats,
  isCrmClientType,
  isCrmCommercialStatus,
  isCrmLeadStage,
  isCrmPersonOrigin,
  isCrmCommercialPotential,
  districtFromPostalCode,
  writeCrmAudit,
} from "@/lib/crm";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { id } = await ctx.params;
  const person = await db.crmPerson.findUnique({
    where: { id },
    include: {
      ...crmPersonInclude,
      notes: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          createdBy: { select: { id: true, name: true, email: true } },
        },
      },
      followUps: {
        orderBy: { scheduledAt: "asc" },
        take: 50,
        include: {
          assignee: { select: { id: true, name: true, email: true } },
          createdBy: { select: { id: true, name: true, email: true } },
        },
      },
      events: {
        orderBy: { createdAt: "desc" },
        take: 80,
        include: {
          createdBy: { select: { id: true, name: true, email: true } },
        },
      },
      customValues: { include: { field: true } },
      attachments: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          uploadedBy: { select: { id: true, name: true } },
        },
      },
      complaints: {
        orderBy: { openedAt: "desc" },
        take: 50,
        include: {
          assignee: { select: { id: true, name: true } },
        },
      },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          actor: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });
  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [commerce, customFieldDefs] = await Promise.all([
    getPersonCommerceStats(person.userId),
    db.crmCustomFieldDef.findMany({
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    }),
  ]);
  return NextResponse.json({ ...person, commerce, customFieldDefs });
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;

  const { id } = await ctx.params;
  try {
    const existing = await db.crmPerson.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (body.fullName !== undefined) data.fullName = String(body.fullName).trim();
    if (body.companyName !== undefined)
      data.companyName = body.companyName ? String(body.companyName).trim() : null;
    if (body.vatNumber !== undefined)
      data.vatNumber = body.vatNumber ? String(body.vatNumber).trim() : null;
    if (body.email !== undefined)
      data.email = body.email ? String(body.email).trim().toLowerCase() : null;
    if (body.phone !== undefined)
      data.phone = body.phone ? String(body.phone).trim() : null;
    if (body.mobile !== undefined)
      data.mobile = body.mobile ? String(body.mobile).trim() : null;
    if (body.address !== undefined)
      data.address = body.address ? String(body.address).trim() : null;
    if (body.postalCode !== undefined)
      data.postalCode = body.postalCode ? String(body.postalCode).trim() : null;
    if (body.city !== undefined)
      data.city = body.city ? String(body.city).trim() : null;
    if (body.district !== undefined) {
      data.district = body.district ? String(body.district).trim() : null;
    } else if (body.postalCode !== undefined) {
      data.district =
        districtFromPostalCode(
          body.postalCode ? String(body.postalCode).trim() : null
        ) || existing.district;
    }
    if (body.country !== undefined)
      data.country = body.country ? String(body.country).trim() : "PT";
    if (body.birthDate !== undefined)
      data.birthDate = body.birthDate ? new Date(body.birthDate) : null;
    if (body.origin !== undefined)
      data.origin = isCrmPersonOrigin(body.origin) ? body.origin : null;
    if (body.clientType !== undefined && isCrmClientType(body.clientType))
      data.clientType = body.clientType;
    if (
      body.commercialStatus !== undefined &&
      isCrmCommercialStatus(body.commercialStatus)
    )
      data.commercialStatus = body.commercialStatus;
    if (body.leadStage !== undefined)
      data.leadStage = isCrmLeadStage(body.leadStage) ? body.leadStage : null;
    if (body.commercialPotential !== undefined)
      data.commercialPotential = isCrmCommercialPotential(
        body.commercialPotential
      )
        ? body.commercialPotential
        : null;
    if (body.ownerId !== undefined) data.ownerId = body.ownerId || null;
    if (body.userId !== undefined) {
      if (body.userId) {
        const taken = await db.crmPerson.findFirst({
          where: { userId: body.userId, NOT: { id } },
        });
        if (taken) {
          return NextResponse.json(
            { error: "User already linked to another person" },
            { status: 409 }
          );
        }
      }
      data.userId = body.userId || null;
    }

    const person = await db.crmPerson.update({
      where: { id },
      data,
      include: crmPersonInclude,
    });

    if (
      body.commercialStatus !== undefined &&
      body.commercialStatus !== existing.commercialStatus
    ) {
      await db.crmPersonEvent.create({
        data: {
          personId: id,
          type: "STATUS_CHANGED",
          title: "Estado comercial",
          body: `${existing.commercialStatus} → ${body.commercialStatus}`,
          createdById: session?.user?.id || null,
        },
      });
    }
    if (
      body.leadStage !== undefined &&
      body.leadStage !== existing.leadStage
    ) {
      await db.crmPersonEvent.create({
        data: {
          personId: id,
          type: "STAGE_CHANGED",
          title: "Etapa da lead",
          body: `${existing.leadStage || "—"} → ${body.leadStage || "—"}`,
          createdById: session?.user?.id || null,
        },
      });
    }

    await writeCrmAudit({
      personId: id,
      actorId: session?.user?.id,
      action: "UPDATE_PERSON",
      entityType: "CrmPerson",
      entityId: id,
      summary: "Ficha atualizada",
      before: {
        commercialStatus: existing.commercialStatus,
        leadStage: existing.leadStage,
        clientType: existing.clientType,
      },
      after: {
        commercialStatus: person.commercialStatus,
        leadStage: person.leadStage,
        clientType: person.clientType,
      },
    });

    const commerce = await getPersonCommerceStats(person.userId);
    return NextResponse.json({ ...person, commerce });
  } catch (e) {
    console.error("crm people PATCH", e);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { id } = await ctx.params;
  try {
    await db.crmPerson.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
