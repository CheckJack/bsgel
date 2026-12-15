import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  requireCrmAdmin,
  CRM_OPEN_FOLLOW_UP_STATUSES,
  CRM_LEAD_COMMERCIAL_STATUSES,
} from "@/lib/crm";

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

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export async function GET() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const weekEnd = endOfDay(new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000));
  const monthStart = startOfMonth(now);
  const d90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const d180 = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);

  const openStatuses = [...CRM_OPEN_FOLLOW_UP_STATUSES];

  const [
    totalPeople,
    finalClients,
    professionals,
    leads,
    newThisMonth,
    followUpsToday,
    followUpsOverdue,
    followUpsWeek,
    leadsNotContacted,
    leadsNurturing,
    recentPeople,
    recentEvents,
    todayFollowUps,
    overdueFollowUps,
  ] = await Promise.all([
    db.crmPerson.count(),
    db.crmPerson.count({ where: { clientType: "FINAL" } }),
    db.crmPerson.count({ where: { clientType: "PROFESSIONAL" } }),
    db.crmPerson.count({
      where: { commercialStatus: { in: [...CRM_LEAD_COMMERCIAL_STATUSES] } },
    }),
    db.crmPerson.count({ where: { registeredAt: { gte: monthStart } } }),
    db.crmFollowUp.count({
      where: {
        status: { in: openStatuses },
        scheduledAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    db.crmFollowUp.count({
      where: {
        status: { in: openStatuses },
        scheduledAt: { lt: todayStart },
      },
    }),
    db.crmFollowUp.count({
      where: {
        status: { in: openStatuses },
        scheduledAt: { gte: todayStart, lte: weekEnd },
      },
    }),
    db.crmPerson.count({
      where: {
        commercialStatus: { in: [...CRM_LEAD_COMMERCIAL_STATUSES] },
        leadStage: { in: ["NEW_LEAD", "NOT_CONTACTED"] },
      },
    }),
    db.crmPerson.count({ where: { commercialStatus: "NURTURING" } }),
    db.crmPerson.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        fullName: true,
        clientType: true,
        commercialStatus: true,
        city: true,
        createdAt: true,
      },
    }),
    db.crmPersonEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 12,
      include: {
        person: { select: { id: true, fullName: true } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
    db.crmFollowUp.findMany({
      where: {
        status: { in: openStatuses },
        scheduledAt: { gte: todayStart, lte: todayEnd },
      },
      include: {
        person: { select: { id: true, fullName: true } },
      },
      orderBy: { scheduledAt: "asc" },
      take: 20,
    }),
    db.crmFollowUp.findMany({
      where: {
        status: { in: openStatuses },
        scheduledAt: { lt: todayStart },
      },
      include: {
        person: { select: { id: true, fullName: true } },
      },
      orderBy: { scheduledAt: "asc" },
      take: 20,
    }),
  ]);

  // Inactive proxies: ACTIVE people linked to users whose last paid order is old
  // (approx via commercialStatus already set on backfill/sync)
  const inactive90 = await db.crmPerson.count({
    where: { commercialStatus: "INACTIVE" },
  });
  const needFollowUp = followUpsToday + followUpsOverdue;

  return NextResponse.json({
    counts: {
      totalPeople,
      finalClients,
      professionals,
      leads,
      newThisMonth,
      inactive: inactive90,
      inactive90Hint: "commercialStatus=INACTIVE (last purchase >180d on sync)",
      since90Proxy: inactive90,
      since180Proxy: inactive90,
      needFollowUp,
      leadsNotContacted,
      leadsNurturing,
      followUpsToday,
      followUpsOverdue,
      followUpsWeek,
      tasksToday: followUpsToday,
      tasksWeek: followUpsWeek,
    },
    todayQueue: {
      overdue: overdueFollowUps,
      today: todayFollowUps,
    },
    recentPeople,
    recentEvents,
  });
}
