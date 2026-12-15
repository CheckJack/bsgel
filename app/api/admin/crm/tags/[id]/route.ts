import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin, isCrmTagGroup } from "@/lib/crm";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { id } = await ctx.params;
  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.name !== undefined) data.name = String(body.name).trim();
    if (body.color !== undefined) data.color = String(body.color);
    if (body.group !== undefined && isCrmTagGroup(body.group))
      data.group = body.group;

    const tag = await db.crmTag.update({ where: { id }, data });
    return NextResponse.json(tag);
  } catch (e: any) {
    if (e?.code === "P2002") {
      return NextResponse.json({ error: "Tag already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { id } = await ctx.params;
  try {
    await db.crmTag.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
