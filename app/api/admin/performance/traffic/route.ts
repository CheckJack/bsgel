import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { parsePerformancePeriod } from "@/lib/performance";
import {
  fetchGa4Traffic,
  fetchSearchConsole,
  integrationStatuses,
} from "@/lib/performance/integrations";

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

    const [traffic, seo] = await Promise.all([
      fetchGa4Traffic(period.start, period.end),
      fetchSearchConsole(period.start, period.end),
    ]);

    const statuses = integrationStatuses().filter(
      (s) => s.id === "ga4" || s.id === "search_console"
    );

    return NextResponse.json({
      period: {
        start: period.start.toISOString(),
        end: period.end.toISOString(),
        label: period.label,
      },
      ga4: traffic,
      searchConsole: seo,
      integrations: statuses,
    });
  } catch (err) {
    console.error("[performance/traffic]", err);
    return NextResponse.json(
      { error: "Failed to load traffic performance" },
      { status: 500 }
    );
  }
}
