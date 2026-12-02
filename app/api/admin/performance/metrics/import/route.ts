import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { parsePerformanceMetricsCsv } from "@/lib/performance";

export const dynamic = "force-dynamic";

/**
 * Bulk-import manual metrics from CSV (V3 — Threads / X / Quora and any channel).
 * Accepts multipart file field "file" or raw text/csv body / JSON { csv: string }.
 */
export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error) return error;

  try {
    const contentType = req.headers.get("content-type") || "";
    let csvText = "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (file && typeof file === "object" && "text" in file) {
        csvText = await (file as File).text();
      } else if (typeof form.get("csv") === "string") {
        csvText = String(form.get("csv"));
      }
    } else if (contentType.includes("application/json")) {
      const body = await req.json();
      csvText = typeof body?.csv === "string" ? body.csv : "";
    } else {
      csvText = await req.text();
    }

    if (!csvText.trim()) {
      return NextResponse.json(
        { error: "Provide CSV via file upload or body" },
        { status: 400 }
      );
    }

    const { rows, errors } = parsePerformanceMetricsCsv(csvText);
    if (!rows.length) {
      return NextResponse.json(
        {
          error: "No valid rows to import",
          details: errors,
        },
        { status: 400 }
      );
    }

    const created = await db.$transaction(
      rows.map((row) =>
        db.performanceManualMetric.create({
          data: {
            channel: row.channel,
            metricKey: row.metricKey,
            value: row.value,
            periodStart: row.periodStart,
            periodEnd: row.periodEnd,
            notes: row.notes,
            createdById: session!.user!.id,
          },
        })
      )
    );

    return NextResponse.json({
      imported: created.length,
      skippedErrors: errors,
      ids: created.map((c) => c.id),
    });
  } catch (err) {
    console.error("[performance/metrics/import]", err);
    return NextResponse.json(
      { error: "Failed to import metrics" },
      { status: 500 }
    );
  }
}
