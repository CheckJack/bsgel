import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin, CRM_OPEN_FOLLOW_UP_STATUSES } from "@/lib/crm";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export async function GET() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const now = new Date();
  const todayStart = startOfDay(now);
  const d7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const d90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const open = [...CRM_OPEN_FOLLOW_UP_STATUSES];

  const [
    followUpsToday,
    followUpsOverdue,
    leadsStale,
    inactivePeople,
    singlePurchasePros,
    firstOrdersRecent,
    birthdaysSoon,
  ] = await Promise.all([
    db.crmFollowUp.findMany({
      where: {
        status: { in: open },
        scheduledAt: {
          gte: todayStart,
          lt: new Date(todayStart.getTime() + 24 * 60 * 60 * 1000),
        },
      },
      include: { person: { select: { id: true, fullName: true } } },
      orderBy: { scheduledAt: "asc" },
      take: 30,
    }),
    db.crmFollowUp.findMany({
      where: { status: { in: open }, scheduledAt: { lt: todayStart } },
      include: { person: { select: { id: true, fullName: true } } },
      orderBy: { scheduledAt: "asc" },
      take: 30,
    }),
    db.crmPerson.findMany({
      where: {
        commercialStatus: { in: ["POTENTIAL", "NURTURING"] },
        leadStage: { in: ["NEW_LEAD", "NOT_CONTACTED"] },
        updatedAt: { lt: d7 },
      },
      select: { id: true, fullName: true, city: true, leadStage: true, updatedAt: true },
      take: 30,
      orderBy: { updatedAt: "asc" },
    }),
    db.crmPerson.findMany({
      where: { commercialStatus: "INACTIVE" },
      select: { id: true, fullName: true, city: true, updatedAt: true },
      take: 30,
      orderBy: { updatedAt: "desc" },
    }),
    // Professionals with exactly one non-cancelled order (approx via ACTIVE + check)
    db.crmPerson.findMany({
      where: {
        clientType: "PROFESSIONAL",
        commercialStatus: { in: ["ACTIVE", "INACTIVE"] },
        userId: { not: null },
      },
      select: {
        id: true,
        fullName: true,
        userId: true,
        user: {
          select: {
            _count: {
              select: {
                orders: { where: { status: { not: "CANCELLED" } } },
              },
            },
          },
        },
      },
      take: 80,
    }),
    db.crmPersonEvent.findMany({
      where: {
        type: "ORDER",
        createdAt: { gte: d90 },
        body: { contains: "registada" },
      },
      include: { person: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.crmPerson.findMany({
      where: {
        birthDate: { not: null },
      },
      select: { id: true, fullName: true, birthDate: true },
      take: 200,
    }),
  ]);

  const singlePurchase = singlePurchasePros
    .filter((p) => (p.user?._count?.orders || 0) === 1)
    .slice(0, 20)
    .map((p) => ({ id: p.id, fullName: p.fullName }));

  const month = now.getMonth();
  const day = now.getDate();
  const birthdays = birthdaysSoon
    .filter((p) => {
      if (!p.birthDate) return false;
      const b = new Date(p.birthDate);
      return b.getMonth() === month && Math.abs(b.getDate() - day) <= 3;
    })
    .slice(0, 15);

  const counts = {
    followUpsToday: followUpsToday.length,
    followUpsOverdue: followUpsOverdue.length,
    leadsStale: leadsStale.length,
    inactive: inactivePeople.length,
    singlePurchase: singlePurchase.length,
    firstOrdersRecent: firstOrdersRecent.length,
    birthdays: birthdays.length,
  };

  return NextResponse.json({
    counts,
    total:
      counts.followUpsToday +
      counts.followUpsOverdue +
      counts.leadsStale +
      counts.inactive +
      counts.singlePurchase +
      counts.birthdays,
    followUpsToday,
    followUpsOverdue,
    leadsStale,
    inactivePeople,
    singlePurchase,
    firstOrdersRecent,
    birthdays,
  });
}
