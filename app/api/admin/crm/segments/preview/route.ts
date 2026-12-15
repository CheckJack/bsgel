import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin } from "@/lib/crm";
import {
  buildPersonWhereFromRules,
  extractMinOrders,
  parseSegmentRules,
  type SegmentRule,
} from "@/lib/crm/segment-query";

export async function POST(req: NextRequest) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    let rules: SegmentRule[] = parseSegmentRules(body.rules);

    if (body.segmentId && (!rules || rules.length === 0)) {
      const seg = await db.crmSegment.findUnique({
        where: { id: body.segmentId },
      });
      if (!seg) {
        return NextResponse.json({ error: "Segment not found" }, { status: 404 });
      }
      rules = parseSegmentRules(seg.rules);
    }

    const where = buildPersonWhereFromRules(rules);
    const minOrders = extractMinOrders(rules);
    const marketingOnly = body.marketingOnly === true;

    let people = await db.crmPerson.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        city: true,
        district: true,
        clientType: true,
        commercialStatus: true,
        leadStage: true,
        userId: true,
        user: {
          select: {
            marketingConsent: true,
            _count: {
              select: { orders: { where: { status: { not: "CANCELLED" } } } },
            },
          },
        },
      },
      orderBy: { fullName: "asc" },
      take: 2000,
    });

    if (minOrders && minOrders > 1) {
      people = people.filter(
        (p) => (p.user?._count?.orders || 0) >= minOrders
      );
    }

    if (marketingOnly) {
      people = people.filter(
        (p) => p.email && p.user?.marketingConsent === true
      );
    }

    const exportCsv = body.export === "csv";
    if (exportCsv) {
      // Only consented contacts with email
      const rows = people.filter(
        (p) => p.email && p.user?.marketingConsent === true
      );
      const header = "fullName,email,phone,city,clientType,commercialStatus";
      const lines = rows.map((p) =>
        [
          p.fullName,
          p.email,
          p.phone || "",
          p.city || "",
          p.clientType,
          p.commercialStatus,
        ]
          .map((c) => `"${String(c).replace(/"/g, '""')}"`)
          .join(",")
      );
      const csv = [header, ...lines].join("\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="crm-segment.csv"',
        },
      });
    }

    return NextResponse.json({
      total: people.length,
      marketingEligible: people.filter(
        (p) => p.email && p.user?.marketingConsent === true
      ).length,
      people: people.slice(0, Number(body.limit) || 50),
    });
  } catch (e) {
    console.error("segment preview", e);
    return NextResponse.json({ error: "Preview failed" }, { status: 500 });
  }
}
