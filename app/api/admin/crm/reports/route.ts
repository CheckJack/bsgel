import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  requireCrmAdmin,
  CRM_CLIENT_TYPES,
  CRM_COMMERCIAL_STATUSES,
  CRM_LEAD_STAGES,
  CRM_PERSON_ORIGINS,
  CRM_OPEN_FOLLOW_UP_STATUSES,
} from "@/lib/crm";

export async function GET() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [
    byClientType,
    byStatus,
    byOrigin,
    byDistrict,
    byLeadStage,
    newThisMonth,
    newPrevMonth,
    convertedLeads,
    totalLeadsEver,
    followUpsDone,
    followUpsOpen,
    followUpsOverdue,
    topPeople,
  ] = await Promise.all([
    Promise.all(
      CRM_CLIENT_TYPES.map(async (clientType) => ({
        clientType,
        count: await db.crmPerson.count({ where: { clientType } }),
      }))
    ),
    Promise.all(
      CRM_COMMERCIAL_STATUSES.map(async (commercialStatus) => ({
        commercialStatus,
        count: await db.crmPerson.count({ where: { commercialStatus } }),
      }))
    ),
    Promise.all(
      CRM_PERSON_ORIGINS.map(async (origin) => ({
        origin,
        count: await db.crmPerson.count({ where: { origin } }),
      }))
    ),
    db.crmPerson.groupBy({
      by: ["district"],
      _count: true,
      where: { district: { not: null } },
      orderBy: { _count: { district: "desc" } },
      take: 15,
    }),
    Promise.all(
      CRM_LEAD_STAGES.map(async (leadStage) => ({
        leadStage,
        count: await db.crmPerson.count({ where: { leadStage } }),
      }))
    ),
    db.crmPerson.count({ where: { registeredAt: { gte: monthStart } } }),
    db.crmPerson.count({
      where: {
        registeredAt: { gte: prevMonthStart, lt: monthStart },
      },
    }),
    db.crmPerson.count({
      where: {
        OR: [
          { leadStage: "FIRST_ORDER" },
          { commercialStatus: { in: ["ACTIVE", "VIP"] }, userId: { not: null } },
        ],
      },
    }),
    db.crmPerson.count({
      where: {
        OR: [
          { commercialStatus: { in: ["POTENTIAL", "NURTURING"] } },
          { leadStage: { not: null } },
        ],
      },
    }),
    db.crmFollowUp.count({ where: { status: "DONE" } }),
    db.crmFollowUp.count({
      where: { status: { in: [...CRM_OPEN_FOLLOW_UP_STATUSES] } },
    }),
    db.crmFollowUp.count({
      where: {
        status: { in: [...CRM_OPEN_FOLLOW_UP_STATUSES] },
        scheduledAt: { lt: todayStart },
      },
    }),
    db.crmPerson.findMany({
      where: { userId: { not: null } },
      select: {
        id: true,
        fullName: true,
        clientType: true,
        commercialStatus: true,
        city: true,
        userId: true,
      },
      take: 200,
    }),
  ]);

  // Top spenders from linked users
  const userIds = topPeople.map((p) => p.userId!).filter(Boolean);
  const orderAggs = userIds.length
    ? await db.order.groupBy({
        by: ["userId"],
        where: {
          userId: { in: userIds },
          status: { not: "CANCELLED" },
        },
        _sum: { total: true },
        _count: true,
      })
    : [];
  const spendByUser = new Map(
    orderAggs.map((o) => [
      o.userId,
      { total: Number(o._sum.total || 0), count: o._count },
    ])
  );
  const topSpenders = topPeople
    .map((p) => ({
      id: p.id,
      fullName: p.fullName,
      clientType: p.clientType,
      commercialStatus: p.commercialStatus,
      city: p.city,
      totalSpent: spendByUser.get(p.userId!)?.total || 0,
      orderCount: spendByUser.get(p.userId!)?.count || 0,
    }))
    .filter((p) => p.orderCount > 0)
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 15);

  const conversionRate =
    totalLeadsEver > 0
      ? Math.round((convertedLeads / totalLeadsEver) * 1000) / 10
      : 0;

  // Avg days to first order for people with user + orders
  const withFirstOrder = await db.crmPerson.findMany({
    where: {
      userId: { not: null },
      leadStage: "FIRST_ORDER",
    },
    select: {
      registeredAt: true,
      user: {
        select: {
          orders: {
            where: { status: { not: "CANCELLED" } },
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { createdAt: true },
          },
        },
      },
    },
    take: 200,
  });
  const deltas: number[] = [];
  for (const p of withFirstOrder) {
    const first = p.user?.orders?.[0]?.createdAt;
    if (!first) continue;
    deltas.push(
      (first.getTime() - p.registeredAt.getTime()) / (24 * 60 * 60 * 1000)
    );
  }
  const avgDaysToFirstOrder =
    deltas.length > 0
      ? Math.round((deltas.reduce((a, b) => a + b, 0) / deltas.length) * 10) / 10
      : null;

  return NextResponse.json({
    byClientType,
    byStatus,
    byOrigin: byOrigin.filter((r) => r.count > 0),
    byDistrict: byDistrict.map((d) => ({
      district: d.district,
      count: d._count,
    })),
    byLeadStage,
    newThisMonth,
    newPrevMonth,
    convertedLeads,
    totalLeadsEver,
    conversionRate,
    avgDaysToFirstOrder,
    followUps: {
      done: followUpsDone,
      open: followUpsOpen,
      overdue: followUpsOverdue,
    },
    topSpenders,
  });
}
