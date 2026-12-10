import { db } from "@/lib/db";
import type { HomeHeroCampaign, HomeHeroStarsMode, HomeHeroStatus } from "@prisma/client";

export const HOME_HERO_IMAGE_SPECS = {
  mobile: { width: 1600, height: 900, label: "Mobile" },
  tablet: { width: 2048, height: 1040, label: "Tablet" },
  desktop: { width: 1600, height: 1800, label: "Desktop" },
} as const;

export type HomeHeroImageSlot = keyof typeof HOME_HERO_IMAGE_SPECS;

/** Hardcoded live defaults — used when no campaign is published. */
export const HOME_HERO_FALLBACK_ASSETS = {
  imageMobile: "/home-main-hero-mobile.png?v=20261002",
  imageTablet: "/home-main-hero-tablet.png?v=20261002",
  imageDesktop: "/home-main-hero-desktop.png?v=20261002",
  badgeImage: "/home-hero-badge.svg",
  ctaHref: "/colours",
} as const;

export type HomeHeroPublicContent = {
  id: string | null;
  name: string | null;
  status: HomeHeroStatus | "FALLBACK";
  showEyebrow: boolean;
  starsMode: HomeHeroStarsMode;
  eyebrowEn: string;
  eyebrowPt: string;
  eyebrowMobileEn: string;
  eyebrowMobilePt: string;
  titleLine1En: string;
  titleLine1Pt: string;
  titleLine2En: string;
  titleLine2Pt: string;
  subtitleEn: string;
  subtitlePt: string;
  ctaLabelEn: string;
  ctaLabelPt: string;
  ctaHref: string;
  imageAltEn: string;
  imageAltPt: string;
  imageMobileUrl: string;
  imageTabletUrl: string;
  imageDesktopUrl: string;
  showBadge: boolean;
  badgeImageUrl: string;
  badgeAltEn: string;
  badgeAltPt: string;
};

export type HomeHeroCampaignInput = {
  name: string;
  showEyebrow?: boolean;
  starsMode?: HomeHeroStarsMode;
  eyebrowEn?: string;
  eyebrowPt?: string;
  eyebrowMobileEn?: string;
  eyebrowMobilePt?: string;
  titleLine1En?: string;
  titleLine1Pt?: string;
  titleLine2En?: string;
  titleLine2Pt?: string;
  subtitleEn?: string;
  subtitlePt?: string;
  ctaLabelEn?: string;
  ctaLabelPt?: string;
  ctaHref?: string;
  imageAltEn?: string;
  imageAltPt?: string;
  imageMobileUrl?: string | null;
  imageTabletUrl?: string | null;
  imageDesktopUrl?: string | null;
  showBadge?: boolean;
  badgeImageUrl?: string | null;
  badgeAltEn?: string;
  badgeAltPt?: string;
};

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

export function seedCampaignFromLiveDefaults(name: string): HomeHeroCampaignInput {
  return {
    name,
    showEyebrow: true,
    starsMode: "STARS",
    eyebrowEn: "1,000,000+ Happy Customers",
    eyebrowPt: "1.000.000+ Clientes Satisfeitos",
    eyebrowMobileEn: "1M+ Happy Customers",
    eyebrowMobilePt: "1M+ Clientes Satisfeitos",
    titleLine1En: "Healthy Nails",
    titleLine1Pt: "Unhas Saudáveis",
    titleLine2En: "Start Here",
    titleLine2Pt: "Começam Aqui",
    subtitleEn: "Online shop for gel nails · Healthy · Vegan · Cruelty Free · Non-Toxic",
    subtitlePt:
      "Loja online de unhas de gel · Saudável · Vegan · Cruelty Free · Não Tóxico",
    ctaLabelEn: "Discover Colours",
    ctaLabelPt: "Descobrir as cores",
    ctaHref: "/colours",
    imageAltEn: "Bio Sculpture manicure with builder gel and nail colours",
    imageAltPt: "Manicure Bio Sculpture com gel de construção e cores de unhas",
    imageMobileUrl: "/home-main-hero-mobile.png",
    imageTabletUrl: "/home-main-hero-tablet.png",
    imageDesktopUrl: "/home-main-hero-desktop.png",
    showBadge: true,
    badgeImageUrl: "/home-hero-badge.svg",
    badgeAltEn: "Readers' Choice Awards logo",
    badgeAltPt: "Logótipo Readers' Choice Awards",
  };
}
