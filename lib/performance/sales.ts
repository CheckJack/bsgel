import { db } from "@/lib/db";
import {
  isPaidOrder,
  isSaleOrder,
  money,
  parsePeriod,
} from "@/lib/financials";

const orderSelect = {
  id: true,
  total: true,
  status: true,
  shopPaymentMethod: true,
  manualPaymentStatus: true,
  createdAt: true,
  items: {
    select: {
      quantity: true,
      price: true,
      product: { select: { id: true, name: true, slug: true } },
    },
  },
  trainingItems: {
    select: {
      quantity: true,
      price: true,
      program: { select: { id: true, title: true } },
    },
  },
} as const;

export function parsePerformancePeriod(params: {
  period?: string | null;
  from?: string | null;
  to?: string | null;
}) {
  if (params.from && params.to) {
    const start = new Date(params.from);
    const end = new Date(params.to);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      return { start, end, label: "custom" as const };
    }
  }
  return parsePeriod(params.period || "30");
}

export async function loadSalesSnapshot(start: Date, end: Date) {
  const orders = await db.order.findMany({
    where: { createdAt: { gte: start, lte: end } },
    select: orderSelect,
  });

  const saleOrders = orders.filter(isSaleOrder);
  const paidOrders = orders.filter(isPaidOrder);

  let productSales = 0;
  let trainingSales = 0;
  const productMap = new Map<
    string,
    { id: string; name: string; slug: string | null; revenue: number; qty: number }
  >();
  const trainingMap = new Map<
    string,
    { id: string; title: string; revenue: number; qty: number }
  >();

  for (const order of saleOrders) {
    for (const item of order.items) {
      const line = Number(item.price) * item.quantity;
      productSales += line;
      const key = item.product.id;
      const existing = productMap.get(key) || {
        id: item.product.id,
        name: item.product.name,
        slug: item.product.slug,
        revenue: 0,
        qty: 0,
      };
      existing.revenue += line;
      existing.qty += item.quantity;
      productMap.set(key, existing);
    }
    for (const item of order.trainingItems) {
      const line = Number(item.price) * item.quantity;
      trainingSales += line;
      const key = item.program?.id || "unknown";
      const existing = trainingMap.get(key) || {
        id: key,
        title: item.program?.title || "Training",
        revenue: 0,
        qty: 0,
      };
      existing.revenue += line;
      existing.qty += item.quantity;
      trainingMap.set(key, existing);
    }
  }

  const netSales = saleOrders.reduce((s, o) => s + Number(o.total), 0);
  const paymentsReceived = paidOrders.reduce((s, o) => s + Number(o.total), 0);
  const aov =
    paidOrders.length > 0 ? money(paymentsReceived / paidOrders.length) : 0;

  // Conversion rate needs sessions from GA4 — null until connected.
  const conversionRate = null as number | null;

  const byDay = new Map<
    string,
    { sales: number; orders: number; productSales: number; trainingSales: number }
  >();
  /** Per-item daily revenue for sparkline series on top lists. */
  const productDay = new Map<string, Map<string, number>>();
  const trainingDay = new Map<string, Map<string, number>>();

  for (const order of saleOrders) {
    const day = order.createdAt.toISOString().slice(0, 10);
    const row = byDay.get(day) || {
      sales: 0,
      orders: 0,
      productSales: 0,
      trainingSales: 0,
    };
    row.sales += Number(order.total);
    row.orders += 1;

    for (const item of order.items) {
      const line = Number(item.price) * item.quantity;
      row.productSales += line;
      const pid = item.product.id;
      if (!productDay.has(pid)) productDay.set(pid, new Map());
      const pm = productDay.get(pid)!;
      pm.set(day, (pm.get(day) || 0) + line);
    }
    for (const item of order.trainingItems) {
      const line = Number(item.price) * item.quantity;
      row.trainingSales += line;
      const tid = item.program?.id || "unknown";
      if (!trainingDay.has(tid)) trainingDay.set(tid, new Map());
      const tm = trainingDay.get(tid)!;
      tm.set(day, (tm.get(day) || 0) + line);
    }

    byDay.set(day, row);
  }

  const sortedDays = Array.from(byDay.keys()).sort((a, b) => a.localeCompare(b));

  const timeSeries = sortedDays.map((date) => {
    const row = byDay.get(date)!;
    return {
      date,
      sales: money(row.sales),
      orders: row.orders,
      productSales: money(row.productSales),
      trainingSales: money(row.trainingSales),
      aov: row.orders > 0 ? money(row.sales / row.orders) : 0,
    };
  });

  function sparkFor(
    dayMap: Map<string, number> | undefined,
    days: string[]
  ): number[] {
    if (!days.length) return [0, 0];
    const series = days.map((d) => money(dayMap?.get(d) || 0));
    return series.length >= 2 ? series : [series[0] || 0, series[0] || 0];
  }

  const topProducts = Array.from(productMap.values())
    .map((p) => ({
      ...p,
      revenue: money(p.revenue),
      sparkline: sparkFor(productDay.get(p.id), sortedDays),
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 12);

  const topTrainings = Array.from(trainingMap.values())
    .map((t) => ({
      ...t,
      revenue: money(t.revenue),
      sparkline: sparkFor(trainingDay.get(t.id), sortedDays),
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  return {
    productSales: money(productSales),
    trainingSales: money(trainingSales),
    netSales: money(netSales),
    paymentsReceived: money(paymentsReceived),
    saleOrderCount: saleOrders.length,
    paidOrderCount: paidOrders.length,
    aov,
    conversionRate,
    topProducts,
    topTrainings,
    timeSeries,
    kpiSeries: {
      productSales: timeSeries.map((d) => d.productSales),
      trainingSales: timeSeries.map((d) => d.trainingSales),
      orders: timeSeries.map((d) => d.orders),
      aov: timeSeries.map((d) => d.aov),
    },
  };
}

export function previousPeriodBounds(start: Date, end: Date) {
  const ms = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - ms);
  return { start: prevStart, end: prevEnd };
}

export function trendPct(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return money(((current - previous) / previous) * 100);
}
