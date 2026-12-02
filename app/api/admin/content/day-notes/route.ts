import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";

export const dynamic = "force-dynamic";

function parseDay(value: string): Date | null {
  // Expect YYYY-MM-DD → store as UTC noon to avoid TZ edge flips
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
  return Number.isNaN(d.getTime()) ? null : d;
}

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const { searchParams } = new URL(req.url);
  const fromStr = searchParams.get("from");
  const toStr = searchParams.get("to");
  if (!fromStr || !toStr) {
    return NextResponse.json({ error: "from and to required" }, { status: 400 });
  }
  const from = new Date(fromStr);
  const to = new Date(toStr);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return NextResponse.json({ error: "Invalid range" }, { status: 400 });
  }

  const notes = await db.contentDayNote.findMany({
    where: { day: { gte: from, lte: to } },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: { day: "asc" },
  });

  return NextResponse.json({
    notes: notes.map((n) => ({
      id: n.id,
      day: dayKey(n.day),
      body: n.body,
      createdBy: n.createdBy,
      updatedAt: n.updatedAt.toISOString(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const body = await req.json();
    const day = typeof body.day === "string" ? parseDay(body.day) : null;
    const text = typeof body.body === "string" ? body.body.trim() : "";
    if (!day) {
      return NextResponse.json({ error: "Invalid day" }, { status: 400 });
    }
    if (!text) {
      return NextResponse.json({ error: "Note body required" }, { status: 400 });
    }

    const note = await db.contentDayNote.create({
      data: {
        day,
        body: text,
        createdById: session.user.id,
      },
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
    return NextResponse.json({ error: "Could not create note" }, { status: 500 });
  }
}
