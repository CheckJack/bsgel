import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { serializeHomeHeroCampaign } from "@/lib/home-hero";
import type { HomeHeroStarsMode } from "@prisma/client";

export const dynamic = "force-dynamic";

const STARS_MODES = new Set<HomeHeroStarsMode>(["STARS", "NONE", "HIDDEN"]);

type Ctx = { params: { id: string } };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const row = await db.homeHeroCampaign.findUnique({ where: { id: params.id } });
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ campaign: serializeHomeHeroCampaign(row) });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const existing = await db.homeHeroCampaign.findUnique({ where: { id: params.id } });
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = (await req.json()) as Record<string, unknown>;
    const data: Record<string, unknown> = {};

    if (typeof body.name === "string") data.name = body.name.trim() || existing.name;
    if (typeof body.showEyebrow === "boolean") data.showEyebrow = body.showEyebrow;
    if (typeof body.starsMode === "string" && STARS_MODES.has(body.starsMode as HomeHeroStarsMode)) {
      data.starsMode = body.starsMode;
    }
    for (const key of [
      "eyebrowEn",
      "eyebrowPt",
      "eyebrowMobileEn",
      "eyebrowMobilePt",
      "titleLine1En",
      "titleLine1Pt",
      "titleLine2En",
      "titleLine2Pt",
      "subtitleEn",
      "subtitlePt",
      "ctaLabelEn",
      "ctaLabelPt",
      "ctaHref",
      "imageAltEn",
      "imageAltPt",
      "badgeAltEn",
      "badgeAltPt",
    ] as const) {
      if (typeof body[key] === "string") data[key] = body[key];
    }
    if (typeof body.showBadge === "boolean") data.showBadge = body.showBadge;
    for (const key of [
      "imageMobileUrl",
      "imageTabletUrl",
      "imageDesktopUrl",
      "badgeImageUrl",
    ] as const) {
      if (body[key] === null) data[key] = null;
      else if (typeof body[key] === "string") data[key] = body[key] || null;
    }

    const row = await db.homeHeroCampaign.update({
      where: { id: params.id },
      data,
    });
    return NextResponse.json({ campaign: serializeHomeHeroCampaign(row) });
  } catch (err) {
    console.error("[admin/home-hero/:id] PATCH failed:", err);
    return NextResponse.json({ error: "Failed to update campaign" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const existing = await db.homeHeroCampaign.findUnique({ where: { id: params.id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.status === "PUBLISHED") {
    return NextResponse.json(
      { error: "Unpublish before deleting a live campaign" },
      { status: 400 }
    );
  }

  await db.homeHeroCampaign.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
