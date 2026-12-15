import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin } from "@/lib/crm";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;

  const { id: personId } = await ctx.params;
  const person = await db.crmPerson.findUnique({ where: { id: personId } });
  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const text = String(body.body || "").trim();
  if (!text) {
    return NextResponse.json({ error: "body required" }, { status: 400 });
  }

  const note = await db.crmPersonNote.create({
    data: {
      personId,
      body: text,
      createdById: session?.user?.id || null,
    },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  await db.crmPersonEvent.create({
    data: {
      personId,
      type: "NOTE",
      title: "Nota",
      body: text.slice(0, 500),
      createdById: session?.user?.id || null,
    },
  });

  return NextResponse.json(note, { status: 201 });
}
