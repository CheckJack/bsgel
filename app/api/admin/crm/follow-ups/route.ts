import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  requireCrmAdmin,
  CRM_OPEN_FOLLOW_UP_STATUSES,
  isCrmFollowUpStatus,
} from "@/lib/crm";
import type { Prisma } from "@prisma/client";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export async function GET(req: NextRequest) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const sp = req.nextUrl.searchParams;
  const filter = sp.get("filter") || "open"; // open | today | overdue | week | done | all
  const assigneeId = sp.get("assigneeId");
  const personId = sp.get("personId");
  const status = sp.get("status");
  const page = Math.max(1, Number(sp.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || 40)));
  const skip = (page - 1) * limit;

  const now = new Date();
  const where: Prisma.CrmFollowUpWhereInput = {};

  if (personId) where.personId = personId;
  if (assigneeId) where.assigneeId = assigneeId;
  if (status && isCrmFollowUpStatus(status)) {
    where.status = status;
  } else if (filter === "open") {
    where.status = { in: [...CRM_OPEN_FOLLOW_UP_STATUSES] };
  } else if (filter === "today") {
    where.status = { in: [...CRM_OPEN_FOLLOW_UP_STATUSES] };
    where.scheduledAt = { gte: startOfDay(now), lte: endOfDay(now) };
  } else if (filter === "overdue") {
    where.status = { in: [...CRM_OPEN_FOLLOW_UP_STATUSES] };
    where.scheduledAt = { lt: startOfDay(now) };
  } else if (filter === "week") {
    const weekEnd = new Date(now);
    weekEnd.setDate(weekEnd.getDate() + 7);
    where.status = { in: [...CRM_OPEN_FOLLOW_UP_STATUSES] };
    where.scheduledAt = { gte: startOfDay(now), lte: endOfDay(weekEnd) };
  } else if (filter === "done") {
    where.status = "DONE";
  }

  const [total, followUps] = await Promise.all([
    db.crmFollowUp.count({ where }),
    db.crmFollowUp.findMany({
      where,
      include: {
        person: {
          select: {
            id: true,
            fullName: true,
            email: true,
            city: true,
            clientType: true,
            commercialStatus: true,
          },
        },
        assignee: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ scheduledAt: "asc" }, { priority: "desc" }],
      skip,
      take: limit,
    }),
  ]);

  return NextResponse.json({ followUps, total, page, limit });
}
