import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  serializeTodo,
  startOfTodayUtc,
  syncTodoAssignees,
  todoInclude,
  validateAdminIds,
} from "@/lib/admin-todos";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "ALL";
  const assignee = searchParams.get("assignee") || "";
  const q = searchParams.get("q")?.trim() || "";
  const sort = searchParams.get("sort") || "due";
  const limit = Math.min(Number(searchParams.get("limit") || 100) || 100, 200);

  const where: any = {};

  if (status === "OVERDUE") {
    where.status = "OPEN";
    where.dueAt = { lt: startOfTodayUtc() };
  } else if (status === "MINE") {
    where.status = "OPEN";
    where.OR = [
      { assigneeId: session.user.id },
      { assignees: { some: { userId: session.user.id } } },
    ];
  } else if (status && status !== "ALL") {
    where.status = status;
  } else if (status === "ALL") {
    where.status = { in: ["OPEN", "DONE"] };
  }

  if (assignee === "unassigned") {
    where.AND = [
      ...(where.AND || []),
      { assigneeId: null },
      { assignees: { none: {} } },
    ];
  } else if (assignee) {
    where.AND = [
      ...(where.AND || []),
      {
        OR: [
          { assigneeId: assignee },
          { assignees: { some: { userId: assignee } } },
        ],
      },
    ];
  }

  if (q) {
    where.AND = [
      ...(where.AND || []),
      {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { notes: { contains: q, mode: "insensitive" } },
        ],
      },
    ];
  }

  let orderBy: any[] = [{ dueAt: "asc" }, { priority: "desc" }, { createdAt: "desc" }];
  if (sort === "priority") {
    orderBy = [{ priority: "desc" }, { dueAt: "asc" }, { createdAt: "desc" }];
  } else if (sort === "created") {
    orderBy = [{ createdAt: "desc" }];
  } else if (sort === "title") {
    orderBy = [{ title: "asc" }];
  }

  const [todos, openCount, overdueCount, mineCount, admins] = await Promise.all([
    db.adminTodo.findMany({
      where,
      include: todoInclude,
      orderBy,
      take: limit,
    }),
    db.adminTodo.count({ where: { status: "OPEN" } }),
    db.adminTodo.count({
      where: { status: "OPEN", dueAt: { lt: startOfTodayUtc() } },
    }),
    db.adminTodo.count({
      where: {
        status: "OPEN",
        OR: [
          { assigneeId: session.user.id },
          { assignees: { some: { userId: session.user.id } } },
        ],
      },
    }),
    db.user.findMany({
      where: { role: "ADMIN", isActive: true },
      select: { id: true, name: true, email: true, image: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    todos: todos.map(serializeTodo),
    counts: { open: openCount, overdue: overdueCount, mine: mineCount },
    admins,
  });
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const body = await req.json();
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const notes =
      body.notes != null ? String(body.notes).trim() || null : null;
    const priority = ["LOW", "NORMAL", "HIGH"].includes(body.priority)
      ? body.priority
      : "NORMAL";
    let dueAt: Date | null = null;
    if (body.dueAt) {
      const d = new Date(body.dueAt);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid due date" }, { status: 400 });
      }
      dueAt = d;
    }

    let assigneeIds: string[] = [];
    if (Array.isArray(body.assigneeIds)) {
      assigneeIds = await validateAdminIds(body.assigneeIds.map(String));
    } else if (body.assigneeId) {
      assigneeIds = await validateAdminIds([String(body.assigneeId)]);
    }

    const todo = await db.adminTodo.create({
      data: {
        title,
        notes,
        priority,
        dueAt,
        assigneeId: assigneeIds[0] || null,
        createdById: session.user.id,
        status: "OPEN",
      },
    });

    if (assigneeIds.length) {
      await syncTodoAssignees(todo.id, assigneeIds);
    }

    const full = await db.adminTodo.findUnique({
      where: { id: todo.id },
      include: todoInclude,
    });

    return NextResponse.json({ todo: serializeTodo(full) }, { status: 201 });
  } catch (err) {
    console.error("Create admin todo failed:", err);
    return NextResponse.json({ error: "Failed to create todo" }, { status: 500 });
  }
}
