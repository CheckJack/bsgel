import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  loadSalesSnapshot,
  parsePerformancePeriod,
  previousPeriodBounds,
  trendPct,
} from "@/lib/performance";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const sp = req.nextUrl.searchParams;
    const period = parsePerformancePeriod({
      period: sp.get("period"),
      from: sp.get("from"),
      to: sp.get("to"),
    });
    const prev = previousPeriodBounds(period.start, period.end);
    const [sales, prevSales] = await Promise.all([
      loadSalesSnapshot(period.start, period.end),
      loadSalesSnapshot(prev.start, prev.end),
    ]);

    return NextResponse.json({
      period: {
        start: period.start.toISOString(),
        end: period.end.toISOString(),
        label: period.label,
      },
      ...sales,
      trends: {
        productSales: trendPct(sales.productSales, prevSales.productSales),
        trainingSales: trendPct(sales.trainingSales, prevSales.trainingSales),
        netSales: trendPct(sales.netSales, prevSales.netSales),
        paymentsReceived: trendPct(
          sales.paymentsReceived,
          prevSales.paymentsReceived
        ),
        orders: trendPct(sales.saleOrderCount, prevSales.saleOrderCount),
        aov: trendPct(sales.aov, prevSales.aov),
      },
    });
  } catch (err) {
    console.error("[performance/sales]", err);
    return NextResponse.json(
      { error: "Failed to load sales performance" },
      { status: 500 }
    );
  }
}
