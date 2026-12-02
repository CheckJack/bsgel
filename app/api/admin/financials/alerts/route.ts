import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  isOutstandingOrder,
  isSaleOrder,
  money,
  monthBounds,
  type GoalMetricValue,
} from "@/lib/financials";

export const dynamic = "force-dynamic";

type Alert = {
  id: string;
  severity: "info" | "warning" | "critical";
  type: string;
  title: string;
  detail: string;
  meta?: Record<string, unknown>;
};

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const { start, end } = monthBounds(year, month);

    const [goals, orders, missingCostProducts, outstanding] = await Promise.all([
      db.financialGoal.findMany({ where: { year, month } }),
      db.order.findMany({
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
      }),
      db.product.findMany({
        where: {
          OR: [{ costPrice: null }, { costPrice: 0 }],
          orderItems: { some: {} },
        },
        select: { id: true, name: true },
        take: 25,
        orderBy: { name: "asc" },
      }),
      db.order.findMany({
        where: {
          status: { not: "CANCELLED" },
          createdAt: { lte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
        select: {
          id: true,
          total: true,
          status: true,
          shopPaymentMethod: true,
          manualPaymentStatus: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: "asc" },
        take: 100,
      }),
    ]);

    const saleOrders = orders.filter(isSaleOrder);
    const netSales = saleOrders.reduce((s, o) => s + Number(o.total), 0);
    let productSales = 0;
    let trainingSales = 0;
    let covered = 0;
    let cogs = 0;
    for (const o of saleOrders) {
      for (const i of o.items) {
        productSales += Number(i.price) * i.quantity;
        const cost = i.product.costPrice != null ? Number(i.product.costPrice) : null;
        if (cost != null && cost > 0) {
          covered += Number(i.price) * i.quantity;
          cogs += cost * i.quantity;
        }
      }
      for (const i of o.trainingItems) {
        trainingSales += Number(i.price) * i.quantity;
      }
    }
    const paid = orders
      .filter(
        (o) =>
          o.status !== "CANCELLED" &&
          !(
            (o.shopPaymentMethod === "MBWAY" ||
              o.shopPaymentMethod === "BANK_TRANSFER") &&
            o.manualPaymentStatus !== "CONFIRMED"
          ) &&
          (o.status !== "PENDING" || !!o.shopPaymentMethod)
      )
      .reduce((s, o) => s + Number(o.total), 0);
    const grossProfit = money(covered - cogs);

    const metricValue: Record<GoalMetricValue, number> = {
      NET_SALES: money(netSales),
      PRODUCT_SALES: money(productSales),
      TRAINING_SALES: money(trainingSales),
      PAYMENTS_RECEIVED: money(paid),
      GROSS_PROFIT: grossProfit,
    };

    const alerts: Alert[] = [];

    for (const g of goals) {
      const current = metricValue[g.metric as GoalMetricValue] ?? 0;
      const target = Number(g.target);
      if (target <= 0) continue;
      const pct = (current / target) * 100;
      // Only warn if we're past day 7 of the month and under a linear pace, or clearly behind
      const day = now.getDate();
      const daysInMonth = end.getDate();
      const expectedPct = (day / daysInMonth) * 100;
      if (pct < expectedPct - 15) {
        alerts.push({
          id: `goal-${g.id}`,
          severity: pct < expectedPct - 35 ? "critical" : "warning",
          type: "GOAL_BEHIND",
          title: "Behind monthly target",
          detail: `${g.label || g.metric}: ${money(pct)}% of target (${money(current)} / ${money(target)}), expected ~${money(expectedPct)}% by now.`,
          meta: { metric: g.metric, current, target, pct },
        });
      }
    }

    if (missingCostProducts.length > 0) {
      alerts.push({
        id: "missing-costs",
        severity: "warning",
        type: "MISSING_COST",
        title: "Products missing purchase cost",
        detail: `${missingCostProducts.length} sold product(s) have no cost price — gross profit is incomplete.`,
        meta: {
          products: missingCostProducts.map((p) => ({ id: p.id, name: p.name })),
        },
      });
    }

    const agedOutstanding = outstanding.filter(isOutstandingOrder);
    if (agedOutstanding.length > 0) {
      const total = agedOutstanding.reduce((s, o) => s + Number(o.total), 0);
      alerts.push({
        id: "outstanding-aged",
        severity: agedOutstanding.length >= 5 ? "critical" : "warning",
        type: "OUTSTANDING_PAYMENT",
        title: "Unpaid sales older than 7 days",
        detail: `${agedOutstanding.length} order(s) totaling ${money(total)} € still awaiting payment confirmation.`,
        meta: {
          count: agedOutstanding.length,
          total: money(total),
          sample: agedOutstanding.slice(0, 5).map((o) => ({
            id: o.id,
            total: Number(o.total),
            customer: o.user.name || o.user.email,
            createdAt: o.createdAt,
          })),
        },
      });
    }

    return NextResponse.json({ alerts, year, month });
  } catch (err) {
    console.error("Financials alerts failed:", err);
    return NextResponse.json({ error: "Failed to load alerts" }, { status: 500 });
  }
}
