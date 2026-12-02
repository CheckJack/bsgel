import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isCrmSegmentEntity, requireCrmAdmin } from "@/lib/crm";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await params;

  try {
    const existing = await db.crmSegment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Segment not found" }, { status: 404 });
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
    if (body.description !== undefined) {
      data.description = body.description?.trim() || null;
    }
    if (body.entityType !== undefined) {
      if (!isCrmSegmentEntity(body.entityType)) {
        return NextResponse.json({ error: "Invalid entity type" }, { status: 400 });
      }
      data.entityType = body.entityType;
    }
    if (body.rules !== undefined) data.rules = body.rules;

    const segment = await db.crmSegment.update({ where: { id }, data });
    return NextResponse.json(segment);
  } catch (err) {
    console.error("CRM update segment:", err);
    return NextResponse.json({ error: "Failed to update segment" }, { status: 500 });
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
    await db.crmSegment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Segment not found" }, { status: 404 });
  }
}
