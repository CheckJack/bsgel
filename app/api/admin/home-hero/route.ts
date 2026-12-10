import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  seedCampaignFromLiveDefaults,
  serializeHomeHeroCampaign,
  type HomeHeroCampaignInput,
} from "@/lib/home-hero";
import type { HomeHeroStarsMode } from "@prisma/client";

export const dynamic = "force-dynamic";

const STARS_MODES = new Set<HomeHeroStarsMode>(["STARS", "NONE", "HIDDEN"]);

function parseStarsMode(raw: unknown): HomeHeroStarsMode {
  if (typeof raw === "string" && STARS_MODES.has(raw as HomeHeroStarsMode)) {
    return raw as HomeHeroStarsMode;
  }
  return "STARS";
}

function pickCreateData(body: Record<string, unknown>, createdBy?: string | null) {
  const seeded = seedCampaignFromLiveDefaults(
    typeof body.name === "string" && body.name.trim()
      ? body.name.trim()
      : "Untitled campaign"
  );
  const input = { ...seeded, ...body } as HomeHeroCampaignInput & {
    name: string;
  };
  return {
    name: input.name.trim() || "Untitled campaign",
    showEyebrow: input.showEyebrow !== false,
    starsMode: parseStarsMode(input.starsMode),
    eyebrowEn: String(input.eyebrowEn ?? ""),
    eyebrowPt: String(input.eyebrowPt ?? ""),
    eyebrowMobileEn: String(input.eyebrowMobileEn ?? ""),
    eyebrowMobilePt: String(input.eyebrowMobilePt ?? ""),
    titleLine1En: String(input.titleLine1En ?? ""),
    titleLine1Pt: String(input.titleLine1Pt ?? ""),
    titleLine2En: String(input.titleLine2En ?? ""),
    titleLine2Pt: String(input.titleLine2Pt ?? ""),
    subtitleEn: String(input.subtitleEn ?? ""),
    subtitlePt: String(input.subtitlePt ?? ""),
    ctaLabelEn: String(input.ctaLabelEn ?? ""),
    ctaLabelPt: String(input.ctaLabelPt ?? ""),
    ctaHref: String(input.ctaHref ?? "/colours") || "/colours",
    imageAltEn: String(input.imageAltEn ?? ""),
    imageAltPt: String(input.imageAltPt ?? ""),
    imageMobileUrl: input.imageMobileUrl || null,
    imageTabletUrl: input.imageTabletUrl || null,
    imageDesktopUrl: input.imageDesktopUrl || null,
    showBadge: input.showBadge !== false,
    badgeImageUrl: input.badgeImageUrl || null,
    badgeAltEn: String(input.badgeAltEn ?? ""),
    badgeAltPt: String(input.badgeAltPt ?? ""),
    createdBy: createdBy || null,
    status: "DRAFT" as const,
  };
}

export async function GET() {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const rows = await db.homeHeroCampaign.findMany({
    orderBy: [{ status: "desc" }, { updatedAt: "desc" }],
  });
  return NextResponse.json({
    campaigns: rows.map(serializeHomeHeroCampaign),
  });
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const fromLive = body.fromLive === true;
    const data = fromLive
      ? {
          ...pickCreateData(
            {
              ...seedCampaignFromLiveDefaults(
                typeof body.name === "string" && body.name.trim()
                  ? body.name.trim()
                  : "Live snapshot"
              ),
            },
            session.user?.id
          ),
        }
      : pickCreateData(body, session.user?.id);

    const row = await db.homeHeroCampaign.create({ data });
    return NextResponse.json({ campaign: serializeHomeHeroCampaign(row) }, { status: 201 });
  } catch (err) {
    console.error("[admin/home-hero] POST failed:", err);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}
