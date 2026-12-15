import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin } from "@/lib/crm";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await ctx.params;
  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.label !== undefined) data.label = String(body.label).trim();
    if (body.fieldType !== undefined) data.fieldType = body.fieldType;
    if (body.options !== undefined) data.options = body.options;
    if (body.required !== undefined) data.required = Boolean(body.required);
    if (body.sortOrder !== undefined) data.sortOrder = Number(body.sortOrder) || 0;
    const field = await db.crmCustomFieldDef.update({ where: { id }, data });
    return NextResponse.json(field);
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id } = await ctx.params;
  try {
    await db.crmCustomFieldDef.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
