import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const existing = await db.contentDayNote.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await req.json();
    const text = typeof body.body === "string" ? body.body.trim() : null;
    if (text === null) {
      return NextResponse.json({ error: "body required" }, { status: 400 });
    }
    if (!text) {
      return NextResponse.json({ error: "Note body required" }, { status: 400 });
    }

    const note = await db.contentDayNote.update({
      where: { id: params.id },
      data: { body: text },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({
      note: {
        id: note.id,
        day: dayKey(note.day),
        body: note.body,
        createdBy: note.createdBy,
        updatedAt: note.updatedAt.toISOString(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not update note" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    await db.contentDayNote.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not delete note" }, { status: 500 });
  }
}
