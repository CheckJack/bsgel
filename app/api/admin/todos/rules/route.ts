import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { adminUserSelect, validateAdminIds } from "@/lib/admin-todos";

export const dynamic = "force-dynamic";

const EVENTS = ["NEW_ORDER", "NEW_MESSAGE", "CERT_REVIEW"] as const;

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const rules = await db.adminTodoAutoRule.findMany({
    include: {
      assignees: { include: { user: { select: adminUserSelect } } },
    },
    orderBy: { event: "asc" },
  });

  // Ensure all event types exist
  for (const event of EVENTS) {
    if (!rules.find((r) => r.event === event)) {
      const defaults: Record<string, string> = {
        NEW_ORDER: "Process order {id}",
        NEW_MESSAGE: "Reply to message from {name}",
        CERT_REVIEW: "Review certification for {name}",
      };
      const created = await db.adminTodoAutoRule.create({
        data: {
          event,
          enabled: false,
          titleTemplate: defaults[event],
          priority: event === "NEW_MESSAGE" ? "NORMAL" : "HIGH",
        },
        include: {
          assignees: { include: { user: { select: adminUserSelect } } },
        },
      });
      rules.push(created);
    }
  }

  const admins = await db.user.findMany({
    where: { role: "ADMIN", isActive: true },
    select: adminUserSelect,
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    rules: rules
      .sort((a, b) => a.event.localeCompare(b.event))
      .map((r) => ({
        ...r,
        assigneeIds: r.assignees.map((a) => a.userId),
        assignees: r.assignees.map((a) => a.user),
      })),
    admins,
  });
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const event = String(body.event || "");
    if (!EVENTS.includes(event as any)) {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }

    let rule = await db.adminTodoAutoRule.findUnique({ where: { event: event as any } });
    if (!rule) {
      rule = await db.adminTodoAutoRule.create({
        data: {
          event: event as any,
          enabled: false,
          titleTemplate: String(body.titleTemplate || event),
          priority: "NORMAL",
        },
      });
    }

    const data: Record<string, unknown> = {};
    if (body.enabled != null) data.enabled = Boolean(body.enabled);
    if (body.titleTemplate != null) {
      const title = String(body.titleTemplate).trim();
      if (!title) {
        return NextResponse.json({ error: "Title template required" }, { status: 400 });
      }
      data.titleTemplate = title;
    }
    if (body.priority != null) {
      if (!["LOW", "NORMAL", "HIGH"].includes(body.priority)) {
        return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
      }
      data.priority = body.priority;
    }

    if (Object.keys(data).length) {
      await db.adminTodoAutoRule.update({ where: { id: rule.id }, data });
    }

    if (Array.isArray(body.assigneeIds)) {
      const ids = await validateAdminIds(body.assigneeIds.map(String));
      await db.$transaction([
        db.adminTodoAutoRuleAssignee.deleteMany({ where: { ruleId: rule.id } }),
        ...(ids.length
          ? [
              db.adminTodoAutoRuleAssignee.createMany({
                data: ids.map((userId) => ({ ruleId: rule!.id, userId })),
                skipDuplicates: true,
              }),
            ]
          : []),
      ]);
      // Enabling with zero assignees is allowed but won't create todos
    }

    const updated = await db.adminTodoAutoRule.findUnique({
      where: { id: rule.id },
      include: {
        assignees: { include: { user: { select: adminUserSelect } } },
      },
    });

    return NextResponse.json({
      rule: {
        ...updated,
        assigneeIds: updated!.assignees.map((a) => a.userId),
        assignees: updated!.assignees.map((a) => a.user),
      },
    });
  } catch (err) {
    console.error("Update todo auto rule failed:", err);
    return NextResponse.json({ error: "Failed to update rule" }, { status: 500 });
  }
}
