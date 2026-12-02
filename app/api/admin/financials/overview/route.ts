import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  isOutstandingOrder,
  isPaidOrder,
  isSaleOrder,
  money,
  parsePeriod,
} from "@/lib/financials";

export const dynamic = "force-dynamic";

type OrderRow = {
  id: string;
  total: any;
  status: string;
  shopPaymentMethod: any;
  manualPaymentStatus: any;
  createdAt: Date;
  items: Array<{
    quantity: number;
    price: any;
    product: { id: string; costPrice: any };
  }>;
  trainingItems: Array<{ quantity: number; price: any }>;
};

function summarize(orders: OrderRow[], expenses: Array<{ amount: any; category: string }>) {
  const saleOrders = orders.filter(isSaleOrder);
  const paidOrders = orders.filter(isPaidOrder);
  const outstandingOrders = orders.filter(isOutstandingOrder);

  let productSales = 0;
  let trainingSales = 0;
  let cogs = 0;
  let cogsCoveredRevenue = 0;
  let cogsMissingLines = 0;

  for (const order of saleOrders) {
    for (const item of order.items) {
      const line = Number(item.price) * item.quantity;
      productSales += line;
      const cost = item.product.costPrice != null ? Number(item.product.costPrice) : null;
      if (cost != null && cost > 0) {
        cogs += cost * item.quantity;
        cogsCoveredRevenue += line;
      } else {
        cogsMissingLines += 1;
      }
    }
    for (const item of order.trainingItems) {
      trainingSales += Number(item.price) * item.quantity;
    }
  }

  const netSales = saleOrders.reduce((s, o) => s + Number(o.total), 0);
  const paymentsReceived = paidOrders.reduce((s, o) => s + Number(o.total), 0);
  const outstanding = outstandingOrders.reduce((s, o) => s + Number(o.total), 0);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const expensesByCategory: Record<string, number> = {};
  for (const e of expenses) {
    expensesByCategory[e.category] = money(
      (expensesByCategory[e.category] || 0) + Number(e.amount)
    );
  }

  const grossProfit = money(cogsCoveredRevenue - cogs);
  const grossMargin =
    cogsCoveredRevenue > 0 ? money((grossProfit / cogsCoveredRevenue) * 100) : null;

  return {
    netSales: money(netSales),
    productSales: money(productSales),
    trainingSales: money(trainingSales),
    paymentsReceived: money(paymentsReceived),
    outstanding: money(outstanding),
    saleOrderCount: saleOrders.length,
    paidOrderCount: paidOrders.length,
    outstandingOrderCount: outstandingOrders.length,
    expenses: money(totalExpenses),
    cogs: money(cogs),
    grossProfit,
    grossMargin,
    cogsCoverage: money(productSales > 0 ? (cogsCoveredRevenue / productSales) * 100 : 0),
    cogsMissingLines,
    estimatedResult: money(netSales - cogs - totalExpenses),
    grossProfitPartial: cogsMissingLines > 0,
    expensesByCategory,
    saleOrders,
    paidOrders,
  };
}

function trendPct(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return money(((current - previous) / previous) * 100);
}

const orderSelect = {
  id: true,
  total: true,
  status: true,
  shopPaymentMethod: true,
  manualPaymentStatus: true,
  shippingAmount: true,
  discountAmount: true,
  createdAt: true,
  items: {
    select: {
      quantity: true,
      price: true,
      product: { select: { id: true, costPrice: true } },
    },
  },
  trainingItems: {
    select: { quantity: true, price: true },
  },
} as const;

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const { start, end, label } = parsePeriod(searchParams.get("period"));
    const durationMs = end.getTime() - start.getTime();
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = new Date(prevEnd.getTime() - durationMs);

    const [orders, previousOrders, expenses, previousExpenses, productsMissingCost] =
      await Promise.all([
        db.order.findMany({
          where: { createdAt: { gte: start, lte: end } },
          select: orderSelect,
        }),
        db.order.findMany({
          where: { createdAt: { gte: prevStart, lte: prevEnd } },
          select: orderSelect,
        }),
        db.expense.findMany({
          where: { incurredAt: { gte: start, lte: end } },
          select: { amount: true, category: true },
        }),
        db.expense.findMany({
          where: { incurredAt: { gte: prevStart, lte: prevEnd } },
          select: { amount: true, category: true },
        }),
        db.product.count({
          where: {
            OR: [{ costPrice: null }, { costPrice: 0 }],
            orderItems: { some: {} },
          },
        }),
      ]);

    const current = summarize(orders as OrderRow[], expenses);
    const previous = summarize(previousOrders as OrderRow[], previousExpenses);

    const salesByDay = new Map<string, number>();
    const paymentsByDay = new Map<string, number>();
    const expensesByDay = new Map<string, number>();
    const cursor = new Date(start);
    while (cursor <= end) {
      const key = cursor.toISOString().slice(0, 10);
      salesByDay.set(key, 0);
      paymentsByDay.set(key, 0);
      expensesByDay.set(key, 0);
      cursor.setDate(cursor.getDate() + 1);
    }
    for (const o of current.saleOrders) {
      const key = o.createdAt.toISOString().slice(0, 10);
      if (salesByDay.has(key)) {
        salesByDay.set(key, money((salesByDay.get(key) || 0) + Number(o.total)));
      }
    }
    for (const o of current.paidOrders) {
      const key = o.createdAt.toISOString().slice(0, 10);
      if (paymentsByDay.has(key)) {
        paymentsByDay.set(
          key,
          money((paymentsByDay.get(key) || 0) + Number(o.total))
        );
      }
    }

    // Load expense dates for series
    const expenseRows = await db.expense.findMany({
      where: { incurredAt: { gte: start, lte: end } },
      select: { amount: true, incurredAt: true },
    });
    for (const e of expenseRows) {
      const key = e.incurredAt.toISOString().slice(0, 10);
      if (expensesByDay.has(key)) {
        expensesByDay.set(
          key,
          money((expensesByDay.get(key) || 0) + Number(e.amount))
        );
      }
    }

    const timeSeries = Array.from(salesByDay.keys()).map((date) => ({
      date,
      sales: salesByDay.get(date) || 0,
      payments: paymentsByDay.get(date) || 0,
      expenses: expensesByDay.get(date) || 0,
    }));

    const collectionRate =
      current.netSales > 0
        ? money((current.paymentsReceived / current.netSales) * 100)
        : 0;

    const { saleOrders: _s, paidOrders: _p, ...kpis } = current;

    return NextResponse.json({
      period: {
        start: start.toISOString(),
        end: end.toISOString(),
        label,
        previousStart: prevStart.toISOString(),
        previousEnd: prevEnd.toISOString(),
      },
      kpis: {
        ...kpis,
        productsMissingCost,
        collectionRate,
        trends: {
          netSales: trendPct(current.netSales, previous.netSales),
          productSales: trendPct(current.productSales, previous.productSales),
          trainingSales: trendPct(current.trainingSales, previous.trainingSales),
          paymentsReceived: trendPct(
            current.paymentsReceived,
            previous.paymentsReceived
          ),
          outstanding: trendPct(current.outstanding, previous.outstanding),
          expenses: trendPct(current.expenses, previous.expenses),
          grossProfit: trendPct(current.grossProfit, previous.grossProfit),
          estimatedResult: trendPct(
            current.estimatedResult,
            previous.estimatedResult
          ),
        },
      },
      composition: [
        { key: "products", label: "Products", value: current.productSales },
        { key: "training", label: "Training", value: current.trainingSales },
      ],
      expensesByCategory: current.expensesByCategory,
      timeSeries,
    });
  } catch (err) {
    console.error("Financials overview failed:", err);
    return NextResponse.json({ error: "Failed to load overview" }, { status: 500 });
  }
}
