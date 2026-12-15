import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin } from "@/lib/crm";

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
  const tagIds: string[] = Array.isArray(body.tagIds)
    ? body.tagIds.filter((t: unknown) => typeof t === "string")
    : [];

  await db.$transaction([
    db.crmTagOnPerson.deleteMany({ where: { personId } }),
    ...tagIds.map((tagId) =>
      db.crmTagOnPerson.create({ data: { personId, tagId } })
    ),
  ]);

  await db.crmPersonEvent.create({
    data: {
      personId,
      type: "TAG",
      title: "Tags atualizadas",
      body: `${tagIds.length} etiqueta(s)`,
      createdById: session?.user?.id || null,
    },
  });

  const tags = await db.crmTagOnPerson.findMany({
    where: { personId },
    include: { tag: true },
  });

  return NextResponse.json({ tags });
}
