import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { adminUserSelect, startOfTodayUtc } from "@/lib/admin-todos";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const days = Math.min(Math.max(Number(searchParams.get("days") || 30) || 30, 7), 365);
  const since = new Date();
  since.setDate(since.getDate() - days);
  since.setHours(0, 0, 0, 0);
  const today = startOfTodayUtc();

  const admins = await db.user.findMany({
    where: { role: "ADMIN", isActive: true },
    select: adminUserSelect,
    orderBy: { name: "asc" },
  });

  const [openByAssignee, overdueByAssignee, doneInRange, timeInRange] =
    await Promise.all([
      db.adminTodoAssignee.groupBy({
        by: ["userId"],
        where: { todo: { status: "OPEN" } },
        _count: { todoId: true },
      }),
      db.adminTodoAssignee.groupBy({
        by: ["userId"],
        where: {
          todo: { status: "OPEN", dueAt: { lt: today } },
        },
        _count: { todoId: true },
      }),
      db.adminTodo.findMany({
        where: {
          status: "DONE",
          completedAt: { gte: since },
        },
        select: {
          assigneeId: true,
          assignees: { select: { userId: true } },
        },
      }),
      db.adminTodoTimeEntry.groupBy({
        by: ["userId"],
        where: { createdAt: { gte: since }, minutes: { gt: 0 } },
        _sum: { minutes: true },
      }),
    ]);

  const openMap = new Map(openByAssignee.map((r) => [r.userId, r._count.todoId]));
  const overdueMap = new Map(
    overdueByAssignee.map((r) => [r.userId, r._count.todoId])
  );
  const timeMap = new Map(
    timeInRange.map((r) => [r.userId, r._sum.minutes || 0])
  );
  const doneMap = new Map<string, number>();
  for (const todo of doneInRange) {
    const ids = new Set<string>();
    if (todo.assigneeId) ids.add(todo.assigneeId);
    for (const a of todo.assignees) ids.add(a.userId);
    Array.from(ids).forEach((id) =>
      doneMap.set(id, (doneMap.get(id) || 0) + 1)
    );
  }

  const rows = admins.map((admin) => ({
    user: admin,
    open: openMap.get(admin.id) || 0,
    overdue: overdueMap.get(admin.id) || 0,
    done: doneMap.get(admin.id) || 0,
    minutes: timeMap.get(admin.id) || 0,
  }));

  const totals = rows.reduce(
    (acc, r) => ({
      open: acc.open + r.open,
      overdue: acc.overdue + r.overdue,
      done: acc.done + r.done,
      minutes: acc.minutes + r.minutes,
    }),
    { open: 0, overdue: 0, done: 0, minutes: 0 }
  );

  return NextResponse.json({ days, since: since.toISOString(), rows, totals });
}
