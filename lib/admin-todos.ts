import { db } from "@/lib/db";
import type {
  AdminTodoAutoEvent,
  AdminTodoPriority,
  AdminTodoSourceType,
} from "@prisma/client";

export const adminUserSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
} as const;

export const todoInclude = {
  assignee: { select: adminUserSelect },
  createdBy: { select: adminUserSelect },
  assignees: {
    include: { user: { select: adminUserSelect } },
  },
  resources: { orderBy: { createdAt: "desc" as const } },
  timeEntries: {
    orderBy: { createdAt: "desc" as const },
    include: { user: { select: adminUserSelect } },
    take: 50,
  },
  _count: { select: { resources: true, timeEntries: true } },
} as const;

export function startOfTodayUtc() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function validateAdminIds(ids: string[]) {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (!unique.length) return [] as string[];
  const admins = await db.user.findMany({
    where: { id: { in: unique }, role: "ADMIN", isActive: true },
    select: { id: true },
  });
  return admins.map((a) => a.id);
}

/** Keep legacy assigneeId in sync with first multi-assignee. */
export async function syncTodoAssignees(todoId: string, assigneeIds: string[]) {
  const ids = await validateAdminIds(assigneeIds);
  await db.$transaction([
    db.adminTodoAssignee.deleteMany({ where: { todoId } }),
    ...(ids.length
      ? [
          db.adminTodoAssignee.createMany({
            data: ids.map((userId) => ({ todoId, userId })),
            skipDuplicates: true,
          }),
        ]
      : []),
    db.adminTodo.update({
      where: { id: todoId },
      data: { assigneeId: ids[0] || null },
    }),
  ]);
  return ids;
}

function fillTemplate(
  template: string,
  vars: Record<string, string | undefined | null>
) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const v = vars[key];
    return v != null && String(v).trim() ? String(v) : "";
  }).replace(/\s+/g, " ").trim();
}

const EVENT_SOURCE: Record<AdminTodoAutoEvent, AdminTodoSourceType> = {
  NEW_ORDER: "ORDER",
  NEW_MESSAGE: "MESSAGE",
  CERT_REVIEW: "CERTIFICATION",
};

/**
 * Fire-and-forget safe auto-todo creator.
 * Never throws to the caller — storefront/order flows must not fail because of todos.
 */
export async function maybeCreateAutoTodo(opts: {
  event: AdminTodoAutoEvent;
  sourceId: string;
  vars?: Record<string, string | undefined | null>;
  priority?: AdminTodoPriority;
}): Promise<void> {
  try {
    const sourceId = String(opts.sourceId || "").trim();
    if (!sourceId) return;

    const rule = await db.adminTodoAutoRule.findUnique({
      where: { event: opts.event },
      include: { assignees: true },
    });
    if (!rule?.enabled) return;
    if (!rule.assignees.length) return;

    const sourceType = EVENT_SOURCE[opts.event];
    const existing = await db.adminTodo.findFirst({
      where: { sourceType, sourceId },
      select: { id: true },
    });
    if (existing) return;

    const title =
      fillTemplate(rule.titleTemplate, {
        id: sourceId,
        ...opts.vars,
      }) || rule.titleTemplate;

    const assigneeIds = rule.assignees.map((a) => a.userId);
    const todo = await db.adminTodo.create({
      data: {
        title,
        priority: opts.priority || rule.priority,
        sourceType,
        sourceId,
        status: "OPEN",
        assigneeId: assigneeIds[0] || null,
      },
    });
    await syncTodoAssignees(todo.id, assigneeIds);
  } catch (err) {
    console.error("[admin-todo-auto] skipped (non-fatal):", opts.event, err);
  }
}

export function serializeTodo(todo: any) {
  const assignees = (todo.assignees || [])
    .map((a: any) => a.user)
    .filter(Boolean);
  const minutesLogged = (todo.timeEntries || []).reduce(
    (sum: number, e: any) => sum + (e.minutes || 0),
    0
  );
  const activeTimer = (todo.timeEntries || []).find(
    (e: any) => e.startedAt && !e.endedAt
  );
  return {
    ...todo,
    assigneeIds: assignees.map((u: any) => u.id),
    assignees,
    minutesLogged,
    activeTimer: activeTimer || null,
  };
}
