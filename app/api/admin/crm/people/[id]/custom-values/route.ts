import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin, writeCrmAudit } from "@/lib/crm";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;
  const { id: personId } = await ctx.params;

  const person = await db.crmPerson.findUnique({ where: { id: personId } });
  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const values: Array<{ fieldId: string; value: string }> = Array.isArray(
    body.values
  )
    ? body.values
    : [];

  for (const row of values) {
    if (!row.fieldId) continue;
    await db.crmCustomFieldValue.upsert({
      where: {
        personId_fieldId: { personId, fieldId: row.fieldId },
      },
      create: {
        personId,
        fieldId: row.fieldId,
        value: String(row.value ?? ""),
      },
      update: { value: String(row.value ?? "") },
    });
  }

  await writeCrmAudit({
    personId,
    actorId: session?.user?.id,
    action: "UPDATE_CUSTOM_FIELDS",
    entityType: "CrmPerson",
    entityId: personId,
    summary: `Campos personalizados atualizados (${values.length})`,
  });

  const customValues = await db.crmCustomFieldValue.findMany({
    where: { personId },
    include: { field: true },
  });
  return NextResponse.json({ customValues });
}
