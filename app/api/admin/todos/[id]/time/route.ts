import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { serializeTodo, todoInclude } from "@/lib/admin-todos";

export const dynamic = "force-dynamic";

function minutesBetween(start: Date, end: Date) {
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000));
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const todo = await db.adminTodo.findUnique({ where: { id: params.id } });
    if (!todo) {
      return NextResponse.json({ error: "Todo not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");

    if (action === "start") {
      const open = await db.adminTodoTimeEntry.findFirst({
        where: {
          userId: session.user.id,
          endedAt: null,
          startedAt: { not: null },
        },
      });
      if (open) {
        return NextResponse.json(
          { error: "Stop your current timer first", openEntryId: open.id, openTodoId: open.todoId },
          { status: 409 }
        );
      }
      await db.adminTodoTimeEntry.create({
        data: {
          todoId: params.id,
          userId: session.user.id,
          startedAt: new Date(),
          minutes: 0,
        },
      });
    } else if (action === "stop") {
      const open = await db.adminTodoTimeEntry.findFirst({
        where: {
          todoId: params.id,
          userId: session.user.id,
          endedAt: null,
          startedAt: { not: null },
        },
        orderBy: { startedAt: "desc" },
      });
      if (!open || !open.startedAt) {
        return NextResponse.json({ error: "No active timer" }, { status: 400 });
      }
      const endedAt = new Date();
      await db.adminTodoTimeEntry.update({
        where: { id: open.id },
        data: {
          endedAt,
          minutes: minutesBetween(open.startedAt, endedAt),
        },
      });
    } else if (action === "manual") {
      const minutes = Math.round(Number(body.minutes) || 0);
      if (minutes < 1 || minutes > 24 * 60) {
        return NextResponse.json({ error: "Minutes must be 1–1440" }, { status: 400 });
      }
      await db.adminTodoTimeEntry.create({
        data: {
          todoId: params.id,
          userId: session.user.id,
          minutes,
          note: body.note != null ? String(body.note).slice(0, 200) : null,
          startedAt: null,
          endedAt: null,
        },
      });
    } else {
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }

    const updated = await db.adminTodo.findUnique({
      where: { id: params.id },
      include: todoInclude,
    });
    return NextResponse.json({ todo: serializeTodo(updated) });
  } catch (err) {
    console.error("Todo time tracking failed:", err);
    return NextResponse.json({ error: "Failed to update time" }, { status: 500 });
  }
}
