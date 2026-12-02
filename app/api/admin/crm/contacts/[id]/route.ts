import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  crmActivityInclude,
  crmContactInclude,
  requireCrmAdmin,
} from "@/lib/crm";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await params;

  const contact = await db.crmContact.findUnique({
    where: { id },
    include: {
      ...crmContactInclude,
      leads: { orderBy: { updatedAt: "desc" }, take: 20 },
      deals: { orderBy: { updatedAt: "desc" }, take: 20 },
      activities: {
        orderBy: { createdAt: "desc" },
        take: 40,
        include: crmActivityInclude,
      },
    },
  });

  if (!contact) {
    return NextResponse.json({ error: "Contact not found" }, { status: 404 });
  }

  return NextResponse.json(contact);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await params;

  try {
    const existing = await db.crmContact.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    const body = await req.json();
    const data: any = {};
    if (body.firstName !== undefined) {
      const firstName = String(body.firstName || "").trim();
      if (!firstName) {
        return NextResponse.json({ error: "First name is required" }, { status: 400 });
      }
      data.firstName = firstName;
    }
    for (const key of ["lastName", "email", "phone", "jobTitle", "notes"] as const) {
      if (body[key] !== undefined) {
        data[key] = body[key] ? String(body[key]).trim() : null;
      }
    }
    if (body.companyId !== undefined) data.companyId = body.companyId || null;
    if (body.ownerId !== undefined) data.ownerId = body.ownerId || null;
    if (body.isPrimary !== undefined) data.isPrimary = Boolean(body.isPrimary);
    if (body.userId !== undefined) {
      if (body.userId) {
        const taken = await db.crmContact.findFirst({
          where: { userId: body.userId, NOT: { id } },
        });
        if (taken) {
          return NextResponse.json(
            { error: "This user is already linked to a CRM contact" },
            { status: 409 }
          );
        }
      }
      data.userId = body.userId || null;
    }

    const contact = await db.crmContact.update({
      where: { id },
      data,
      include: crmContactInclude,
    });

    return NextResponse.json(contact);
  } catch (err) {
    console.error("CRM update contact:", err);
    return NextResponse.json({ error: "Failed to update contact" }, { status: 500 });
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
    await db.crmContact.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Contact not found" }, { status: 404 });
  }
}
