import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin } from "@/lib/crm";

const FIELD_TYPES = ["TEXT", "NUMBER", "DATE", "BOOLEAN", "SELECT"] as const;

export async function GET() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const fields = await db.crmCustomFieldDef.findMany({
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
  });
  return NextResponse.json({ fields });
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const label = String(body.label || "").trim();
    const key =
      String(body.key || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_") ||
      label
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
    if (!label || !key) {
      return NextResponse.json({ error: "label required" }, { status: 400 });
    }
    const fieldType = FIELD_TYPES.includes(body.fieldType)
      ? body.fieldType
      : "TEXT";

    const field = await db.crmCustomFieldDef.create({
      data: {
        key,
        label,
        fieldType,
        options: body.options ?? null,
        required: Boolean(body.required),
        sortOrder: Number(body.sortOrder) || 0,
        createdById: session?.user?.id || null,
      },
    });
    return NextResponse.json(field, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002") {
      return NextResponse.json({ error: "Key already exists" }, { status: 409 });
    }
    console.error(e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
