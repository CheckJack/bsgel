import "server-only";

import { db } from "@/lib/db";
import type { HomeHeroCampaign } from "@prisma/client";
import {
  HOME_HERO_FALLBACK_ASSETS,
  type HomeHeroPublicContent,
} from "@/lib/home-hero-shared";

export {
  HOME_HERO_IMAGE_SPECS,
  HOME_HERO_FALLBACK_ASSETS,
  seedCampaignFromLiveDefaults,
  type HomeHeroImageSlot,
  type HomeHeroPublicContent,
  type HomeHeroCampaignInput,
} from "@/lib/home-hero-shared";

export function serializeHomeHeroCampaign(row: HomeHeroCampaign) {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    previewToken: row.previewToken,
    showEyebrow: row.showEyebrow,
    starsMode: row.starsMode,
    eyebrowEn: row.eyebrowEn,
    eyebrowPt: row.eyebrowPt,
    eyebrowMobileEn: row.eyebrowMobileEn,
    eyebrowMobilePt: row.eyebrowMobilePt,
    titleLine1En: row.titleLine1En,
    titleLine1Pt: row.titleLine1Pt,
    titleLine2En: row.titleLine2En,
    titleLine2Pt: row.titleLine2Pt,
    subtitleEn: row.subtitleEn,
    subtitlePt: row.subtitlePt,
    ctaLabelEn: row.ctaLabelEn,
    ctaLabelPt: row.ctaLabelPt,
    ctaHref: row.ctaHref,
    imageAltEn: row.imageAltEn,
    imageAltPt: row.imageAltPt,
    imageMobileUrl: row.imageMobileUrl,
    imageTabletUrl: row.imageTabletUrl,
    imageDesktopUrl: row.imageDesktopUrl,
    showBadge: row.showBadge,
    badgeImageUrl: row.badgeImageUrl,
    badgeAltEn: row.badgeAltEn,
    badgeAltPt: row.badgeAltPt,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    createdBy: row.createdBy,
  };
}

export function toPublicHomeHeroContent(row: HomeHeroCampaign): HomeHeroPublicContent {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    showEyebrow: row.showEyebrow,
    starsMode: row.starsMode,
    eyebrowEn: row.eyebrowEn,
    eyebrowPt: row.eyebrowPt,
    eyebrowMobileEn: row.eyebrowMobileEn || row.eyebrowEn,
    eyebrowMobilePt: row.eyebrowMobilePt || row.eyebrowPt,
    titleLine1En: row.titleLine1En,
    titleLine1Pt: row.titleLine1Pt,
    titleLine2En: row.titleLine2En,
    titleLine2Pt: row.titleLine2Pt,
    subtitleEn: row.subtitleEn,
    subtitlePt: row.subtitlePt,
    ctaLabelEn: row.ctaLabelEn,
    ctaLabelPt: row.ctaLabelPt,
    ctaHref: row.ctaHref || HOME_HERO_FALLBACK_ASSETS.ctaHref,
    imageAltEn: row.imageAltEn,
    imageAltPt: row.imageAltPt,
    imageMobileUrl: row.imageMobileUrl || HOME_HERO_FALLBACK_ASSETS.imageMobile,
    imageTabletUrl: row.imageTabletUrl || HOME_HERO_FALLBACK_ASSETS.imageTablet,
    imageDesktopUrl: row.imageDesktopUrl || HOME_HERO_FALLBACK_ASSETS.imageDesktop,
    showBadge: row.showBadge,
    badgeImageUrl: row.badgeImageUrl || HOME_HERO_FALLBACK_ASSETS.badgeImage,
    badgeAltEn: row.badgeAltEn,
    badgeAltPt: row.badgeAltPt,
  };
}

/** Null means homepage should use translation fallbacks (current live hero). */
export async function getPublishedHomeHero(): Promise<HomeHeroPublicContent | null> {
  try {
    const row = await db.homeHeroCampaign.findFirst({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
    });
    if (!row) return null;
    return toPublicHomeHeroContent(row);
  } catch (error) {
    console.error("[home-hero] getPublishedHomeHero failed:", error);
    return null;
  }
}

export async function getHomeHeroByPreviewToken(
  token: string
): Promise<HomeHeroPublicContent | null> {
  if (!token?.trim()) return null;
  try {
    const row = await db.homeHeroCampaign.findUnique({
      where: { previewToken: token.trim() },
    });
    if (!row) return null;
    return toPublicHomeHeroContent(row);
  } catch (error) {
    console.error("[home-hero] getHomeHeroByPreviewToken failed:", error);
    return null;
  }
}
