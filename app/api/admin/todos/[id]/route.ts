import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  serializeTodo,
  syncTodoAssignees,
  todoInclude,
  validateAdminIds,
} from "@/lib/admin-todos";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const todo = await db.adminTodo.findUnique({
    where: { id: params.id },
    include: todoInclude,
  });
  if (!todo) {
    return NextResponse.json({ error: "Todo not found" }, { status: 404 });
  }
  return NextResponse.json({ todo: serializeTodo(todo) });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const existing = await db.adminTodo.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Todo not found" }, { status: 404 });
    }

    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (body.title != null) {
      const title = String(body.title).trim();
      if (!title) {
        return NextResponse.json({ error: "Title is required" }, { status: 400 });
      }
      data.title = title;
    }
    if (body.notes !== undefined) {
      data.notes = body.notes != null ? String(body.notes).trim() || null : null;
    }
    if (body.priority != null) {
      if (!["LOW", "NORMAL", "HIGH"].includes(body.priority)) {
        return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
      }
      data.priority = body.priority;
    }
    if (body.dueAt !== undefined) {
      if (body.dueAt == null || body.dueAt === "") {
        data.dueAt = null;
      } else {
        const d = new Date(body.dueAt);
        if (Number.isNaN(d.getTime())) {
          return NextResponse.json({ error: "Invalid due date" }, { status: 400 });
        }
        data.dueAt = d;
      }
    }

    // Multi-assignee preferred; single assigneeId still supported
    let nextAssigneeIds: string[] | null = null;
    if (Array.isArray(body.assigneeIds)) {
      nextAssigneeIds = await validateAdminIds(body.assigneeIds.map(String));
      data.assigneeId = nextAssigneeIds[0] || null;
    } else if (body.assigneeId !== undefined) {
      if (body.assigneeId == null || body.assigneeId === "") {
        nextAssigneeIds = [];
        data.assigneeId = null;
      } else {
        nextAssigneeIds = await validateAdminIds([String(body.assigneeId)]);
        if (!nextAssigneeIds.length) {
          return NextResponse.json({ error: "Invalid assignee" }, { status: 400 });
        }
        data.assigneeId = nextAssigneeIds[0];
      }
    }

    if (body.status != null) {
      if (!["OPEN", "DONE", "ARCHIVED"].includes(body.status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      data.status = body.status;
      if (body.status === "DONE" && existing.status !== "DONE") {
        data.completedAt = new Date();
      } else if (body.status === "OPEN") {
        data.completedAt = null;
      }
    }
    if (body.done === true) {
      data.status = "DONE";
      data.completedAt = new Date();
    } else if (body.done === false) {
      data.status = "OPEN";
      data.completedAt = null;
    }

    await db.adminTodo.update({
      where: { id: params.id },
      data,
    });

    if (nextAssigneeIds) {
      await syncTodoAssignees(params.id, nextAssigneeIds);
    }

    const todo = await db.adminTodo.findUnique({
      where: { id: params.id },
      include: todoInclude,
    });

    return NextResponse.json({ todo: serializeTodo(todo) });
  } catch (err) {
    console.error("Update admin todo failed:", err);
    return NextResponse.json({ error: "Failed to update todo" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    await db.adminTodo.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    if (err?.code === "P2025") {
      return NextResponse.json({ error: "Todo not found" }, { status: 404 });
    }
    console.error("Delete admin todo failed:", err);
    return NextResponse.json({ error: "Failed to delete todo" }, { status: 500 });
  }
}
