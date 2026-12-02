import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  GOAL_METRICS,
  isPaidOrder,
  isSaleOrder,
  money,
  monthBounds,
  type GoalMetricValue,
} from "@/lib/financials";

export const dynamic = "force-dynamic";

function isMetric(v: unknown): v is GoalMetricValue {
  return typeof v === "string" && (GOAL_METRICS as readonly string[]).includes(v);
}

async function computeMetric(
  metric: GoalMetricValue,
  start: Date,
  end: Date
): Promise<number> {
  const orders = await db.order.findMany({
    where: { createdAt: { gte: start, lte: end } },
    select: {
      total: true,
      status: true,
      shopPaymentMethod: true,
      manualPaymentStatus: true,
      items: {
        select: {
          quantity: true,
          price: true,
          product: { select: { costPrice: true } },
        },
      },
      trainingItems: { select: { quantity: true, price: true } },
    },
  });

  const saleOrders = orders.filter(isSaleOrder);
  const paidOrders = orders.filter(isPaidOrder);

  if (metric === "NET_SALES") {
    return money(saleOrders.reduce((s, o) => s + Number(o.total), 0));
  }
  if (metric === "PAYMENTS_RECEIVED") {
    return money(paidOrders.reduce((s, o) => s + Number(o.total), 0));
  }
  if (metric === "PRODUCT_SALES") {
    let n = 0;
    for (const o of saleOrders) {
      for (const i of o.items) n += Number(i.price) * i.quantity;
    }
    return money(n);
  }
  if (metric === "TRAINING_SALES") {
    let n = 0;
    for (const o of saleOrders) {
      for (const i of o.trainingItems) n += Number(i.price) * i.quantity;
    }
    return money(n);
  }
  // GROSS_PROFIT — only lines with cost
  let covered = 0;
  let cogs = 0;
  for (const o of saleOrders) {
    for (const i of o.items) {
      const cost = i.product.costPrice != null ? Number(i.product.costPrice) : null;
      if (cost != null && cost > 0) {
        covered += Number(i.price) * i.quantity;
        cogs += cost * i.quantity;
      }
    }
  }
  return money(covered - cogs);
}

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") || String(now.getFullYear()), 10);
  const month = parseInt(searchParams.get("month") || String(now.getMonth() + 1), 10);

  const goals = await db.financialGoal.findMany({
    where: { year, month },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: { metric: "asc" },
  });

  const { start, end } = monthBounds(year, month);
  // Same point last month (day-of-month capped)
  const day = Math.min(now.getDate(), end.getDate());
  const progressEnd =
    year === now.getFullYear() && month === now.getMonth() + 1
      ? now
      : end;
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevBounds = monthBounds(prevYear, prevMonth);
  const prevProgressEnd = new Date(
    prevYear,
    prevMonth - 1,
    Math.min(day, prevBounds.end.getDate()),
    progressEnd.getHours(),
    progressEnd.getMinutes(),
    progressEnd.getSeconds()
  );

  const enriched = await Promise.all(
    goals.map(async (g) => {
      const metric = g.metric as GoalMetricValue;
      const current = await computeMetric(metric, start, progressEnd);
      const previous = await computeMetric(metric, prevBounds.start, prevProgressEnd);
      const target = Number(g.target);
      const pct = target > 0 ? money((current / target) * 100) : null;
      return {
        ...g,
        target,
        current,
        previous,
        pct,
        vsPreviousPct:
          previous > 0 ? money(((current - previous) / previous) * 100) : null,
      };
    })
  );

  return NextResponse.json({
    year,
    month,
    goals: enriched,
  });
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const body = await req.json().catch(() => ({}));
    if (!isMetric(body.metric)) {
      return NextResponse.json({ error: "Invalid metric" }, { status: 400 });
    }
    const target = Number(body.target);
    if (!Number.isFinite(target) || target < 0) {
      return NextResponse.json({ error: "Invalid target" }, { status: 400 });
    }
    const now = new Date();
    const year = parseInt(String(body.year || now.getFullYear()), 10);
    const month = parseInt(String(body.month || now.getMonth() + 1), 10);
    if (month < 1 || month > 12) {
      return NextResponse.json({ error: "Invalid month" }, { status: 400 });
    }

    const goal = await db.financialGoal.upsert({
      where: {
        metric_year_month: {
          metric: body.metric,
          year,
          month,
        },
      },
      create: {
        metric: body.metric,
        year,
        month,
        target,
        label: body.label ? String(body.label).trim() : null,
        createdById: session.user.id,
      },
      update: {
        target,
        label: body.label !== undefined ? (body.label ? String(body.label).trim() : null) : undefined,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ goal }, { status: 201 });
  } catch (err) {
    console.error("Create goal failed:", err);
    return NextResponse.json({ error: "Failed to save goal" }, { status: 500 });
  }
}
