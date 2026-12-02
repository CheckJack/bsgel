import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { isSaleOrder, money, parsePeriod } from "@/lib/financials";

export const dynamic = "force-dynamic";

type GroupBy = "type" | "product" | "customer" | "channel" | "category";

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const { start, end, label } = parsePeriod(searchParams.get("period"));
    const groupBy = (searchParams.get("groupBy") || "type") as GroupBy;

    const orders = await db.order.findMany({
      where: { createdAt: { gte: start, lte: end } },
      select: {
        id: true,
        total: true,
        status: true,
        shopPaymentMethod: true,
        manualPaymentStatus: true,
        user: { select: { id: true, name: true, email: true } },
        items: {
          select: {
            quantity: true,
            price: true,
            product: {
              select: {
                id: true,
                name: true,
                category: { select: { name: true } },
              },
            },
          },
        },
        trainingItems: {
          select: {
            quantity: true,
            price: true,
            program: { select: { id: true, title: true } },
          },
        },
      },
    });

    const saleOrders = orders.filter(isSaleOrder);

    if (groupBy === "type") {
      let products = 0;
      let training = 0;
      for (const o of saleOrders) {
        for (const i of o.items) products += Number(i.price) * i.quantity;
        for (const i of o.trainingItems) training += Number(i.price) * i.quantity;
      }
      return NextResponse.json({
        period: { start: start.toISOString(), end: end.toISOString(), label },
        groupBy,
        rows: [
          { key: "products", label: "Products", revenue: money(products), count: saleOrders.reduce((n, o) => n + o.items.length, 0) },
          { key: "training", label: "Training", revenue: money(training), count: saleOrders.reduce((n, o) => n + o.trainingItems.length, 0) },
        ].sort((a, b) => b.revenue - a.revenue),
      });
    }

    if (groupBy === "channel") {
      const channelLabel = (key: string) => {
        const labels: Record<string, string> = {
          BANK_TRANSFER: "Bank Transfer",
          STRIPE_CARD: "Stripe Card",
          STRIPE_KLARNA: "Klarna",
          MBWAY: "MB Way",
          UNKNOWN: "Unknown",
        };
        return labels[key] || key;
      };
      const map = new Map<string, { revenue: number; count: number }>();
      for (const o of saleOrders) {
        const key = o.shopPaymentMethod || "UNKNOWN";
        const row = map.get(key) || { revenue: 0, count: 0 };
        row.revenue += Number(o.total);
        row.count += 1;
        map.set(key, row);
      }
      const rows = Array.from(map.entries())
        .map(([key, v]) => ({
          key,
          label: channelLabel(key),
          revenue: money(v.revenue),
          count: v.count,
        }))
        .sort((a, b) => b.revenue - a.revenue);
      return NextResponse.json({
        period: { start: start.toISOString(), end: end.toISOString(), label },
        groupBy,
        rows,
      });
    }

    if (groupBy === "customer") {
      const map = new Map<
        string,
        { label: string; email: string | null; revenue: number; count: number }
      >();
      for (const o of saleOrders) {
        const key = o.user.id;
        const row = map.get(key) || {
          label: o.user.name || o.user.email || key,
          email: o.user.email,
          revenue: 0,
          count: 0,
        };
        row.revenue += Number(o.total);
        row.count += 1;
        map.set(key, row);
      }
      const rows = Array.from(map.entries())
        .map(([key, v]) => ({
          key,
          label: v.label,
          email: v.email,
          revenue: money(v.revenue),
          count: v.count,
        }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 50);
      return NextResponse.json({
        period: { start: start.toISOString(), end: end.toISOString(), label },
        groupBy,
        rows,
      });
    }

    if (groupBy === "category") {
      /** Financials display only — does not rename Category records. */
      const toSentenceCase = (s: string) => {
        const lower = s.toLocaleLowerCase("pt");
        if (!lower) return s;
        return lower.charAt(0).toLocaleUpperCase("pt") + lower.slice(1);
      };
      const map = new Map<string, { revenue: number; count: number }>();
      for (const o of saleOrders) {
        for (const i of o.items) {
          const key = i.product.category?.name || "Uncategorized";
          const row = map.get(key) || { revenue: 0, count: 0 };
          row.revenue += Number(i.price) * i.quantity;
          row.count += i.quantity;
          map.set(key, row);
        }
        if (o.trainingItems.length) {
          const row = map.get("Training") || { revenue: 0, count: 0 };
          for (const i of o.trainingItems) {
            row.revenue += Number(i.price) * i.quantity;
            row.count += i.quantity;
          }
          map.set("Training", row);
        }
      }
      const rows = Array.from(map.entries())
        .map(([key, v]) => ({
          key,
          label: toSentenceCase(key),
          revenue: money(v.revenue),
          count: v.count,
        }))
        .sort((a, b) => b.revenue - a.revenue);
      return NextResponse.json({
        period: { start: start.toISOString(), end: end.toISOString(), label },
        groupBy,
        rows,
      });
    }

    // product (default fallback) — products + training programs
    const map = new Map<
      string,
      { label: string; kind: string; revenue: number; count: number }
    >();
    for (const o of saleOrders) {
      for (const i of o.items) {
        const key = `p:${i.product.id}`;
        const row = map.get(key) || {
          label: i.product.name,
          kind: "product",
          revenue: 0,
          count: 0,
        };
        row.revenue += Number(i.price) * i.quantity;
        row.count += i.quantity;
        map.set(key, row);
      }
      for (const i of o.trainingItems) {
        const key = `t:${i.program.id}`;
        const row = map.get(key) || {
          label: i.program.title,
          kind: "training",
          revenue: 0,
          count: 0,
        };
        row.revenue += Number(i.price) * i.quantity;
        row.count += i.quantity;
        map.set(key, row);
      }
    }
    const rows = Array.from(map.entries())
      .map(([key, v]) => ({
        key,
        label: v.label,
        kind: v.kind,
        revenue: money(v.revenue),
        count: v.count,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 50);

    return NextResponse.json({
      period: { start: start.toISOString(), end: end.toISOString(), label },
      groupBy: "product",
      rows,
    });
  } catch (err) {
    console.error("Financials analysis failed:", err);
    return NextResponse.json({ error: "Failed to load analysis" }, { status: 500 });
  }
}
