/** Client-safe home hero constants/types — no Prisma / db imports. */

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

export type HomeHeroStarsModeShared = "STARS" | "NONE" | string;
export type HomeHeroStatusShared = "DRAFT" | "PUBLISHED" | "FALLBACK" | string;

export type HomeHeroPublicContent = {
  id: string | null;
  name: string | null;
  status: HomeHeroStatusShared;
  showEyebrow: boolean;
  starsMode: HomeHeroStarsModeShared;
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
  starsMode?: HomeHeroStarsModeShared;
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
