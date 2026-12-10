import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  NAIL_TRYON_COST_EUR,
  NAIL_TRYON_LIMITS,
} from "@/lib/nail-tryon/config";
import {
  countNailTryOnUsageToday,
  nailTryOnDayStart,
} from "@/lib/nail-tryon/rate-limit";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const { searchParams } = new URL(req.url);
  const days = Math.min(
    Math.max(Number(searchParams.get("days") || 30) || 30, 1),
    90
  );

  const now = new Date();
  const todayStart = nailTryOnDayStart(now);
  const rangeStart = new Date(todayStart);
  rangeStart.setUTCDate(rangeStart.getUTCDate() - (days - 1));

  const [usedToday, rows, byUser] = await Promise.all([
    countNailTryOnUsageToday(now),
    db.nailTryOnUsage.findMany({
      where: { createdAt: { gte: rangeStart } },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    db.nailTryOnUsage.groupBy({
      by: ["userId"],
      where: { createdAt: { gte: rangeStart } },
      _count: { _all: true },
      _sum: { costEur: true },
      orderBy: { _count: { userId: "desc" } },
      take: 50,
    }),
  ]);

  const userIds = byUser
    .map((r) => r.userId)
    .filter((id): id is string => !!id);
  const users = userIds.length
    ? await db.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, email: true },
      })
    : [];
  const userMap = new Map(users.map((u) => [u.id, u]));

  // Daily buckets for the chart/table
  const dailyMap = new Map<string, { count: number; costEur: number }>();
  for (let i = 0; i < days; i++) {
    const d = new Date(rangeStart);
    d.setUTCDate(rangeStart.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { count: 0, costEur: 0 });
  }
  for (const row of rows) {
    const key = row.createdAt.toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    if (!bucket) continue;
    bucket.count += 1;
    bucket.costEur += Number(row.costEur);
  }

  const rangeCost = rows.reduce((sum, r) => sum + Number(r.costEur), 0);
  const cap = NAIL_TRYON_LIMITS.globalPerDay;

  return NextResponse.json({
    limits: {
      globalPerDay: cap,
      perClientPerDay: NAIL_TRYON_LIMITS.perClientPerDay,
      costPerGenEur: NAIL_TRYON_COST_EUR,
    },
    today: {
      used: usedToday,
      remaining: Math.max(0, cap - usedToday),
      costEur: usedToday * NAIL_TRYON_COST_EUR,
      day: todayStart.toISOString().slice(0, 10),
    },
    range: {
      days,
      from: rangeStart.toISOString().slice(0, 10),
      to: todayStart.toISOString().slice(0, 10),
      generations: rows.length,
      costEur: Number(rangeCost.toFixed(4)),
    },
    daily: Array.from(dailyMap.entries()).map(([day, v]) => ({
      day,
      count: v.count,
      costEur: Number(v.costEur.toFixed(4)),
    })),
    byUser: byUser.map((r) => {
      const u = r.userId ? userMap.get(r.userId) : null;
      return {
        userId: r.userId,
        name: u?.name || null,
        email: u?.email || null,
        count: r._count._all,
        costEur: Number(Number(r._sum.costEur ?? 0).toFixed(4)),
      };
    }),
    recent: rows.slice(0, 100).map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      productSlug: r.productSlug,
      productName: r.productName,
      model: r.model,
      costEur: Number(r.costEur),
      user: r.user,
    })),
  });
}
