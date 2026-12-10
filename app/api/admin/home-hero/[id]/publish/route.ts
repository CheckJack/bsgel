import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { serializeHomeHeroCampaign } from "@/lib/home-hero";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

/** Publish this campaign and demote any other published hero to draft. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const body = (await req.json().catch(() => ({}))) as { unpublish?: boolean };
    const existing = await db.homeHeroCampaign.findUnique({ where: { id: params.id } });
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (body.unpublish) {
      const row = await db.homeHeroCampaign.update({
        where: { id: params.id },
        data: { status: "DRAFT", publishedAt: null },
      });
      return NextResponse.json({ campaign: serializeHomeHeroCampaign(row) });
    }

    if (!existing.imageMobileUrl || !existing.imageTabletUrl || !existing.imageDesktopUrl) {
      return NextResponse.json(
        { error: "Upload mobile, tablet, and desktop images before publishing" },
        { status: 400 }
      );
    }
    if (!existing.titleLine1En.trim() && !existing.titleLine1Pt.trim()) {
      return NextResponse.json(
        { error: "Add at least one title before publishing" },
        { status: 400 }
      );
    }

    const row = await db.$transaction(async (tx) => {
      await tx.homeHeroCampaign.updateMany({
        where: { status: "PUBLISHED", id: { not: params.id } },
        data: { status: "DRAFT", publishedAt: null },
      });
      return tx.homeHeroCampaign.update({
        where: { id: params.id },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      });
    });

    return NextResponse.json({ campaign: serializeHomeHeroCampaign(row) });
  } catch (err) {
    console.error("[admin/home-hero/:id/publish] failed:", err);
    return NextResponse.json({ error: "Failed to update publish state" }, { status: 500 });
  }
}
