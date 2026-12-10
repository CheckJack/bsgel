-- CreateEnum
CREATE TYPE "HomeHeroStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "HomeHeroStarsMode" AS ENUM ('STARS', 'NONE', 'HIDDEN');

-- CreateTable
CREATE TABLE "HomeHeroCampaign" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "HomeHeroStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "previewToken" TEXT NOT NULL,
    "showEyebrow" BOOLEAN NOT NULL DEFAULT true,
    "starsMode" "HomeHeroStarsMode" NOT NULL DEFAULT 'STARS',
    "eyebrowEn" TEXT NOT NULL DEFAULT '',
    "eyebrowPt" TEXT NOT NULL DEFAULT '',
    "eyebrowMobileEn" TEXT NOT NULL DEFAULT '',
    "eyebrowMobilePt" TEXT NOT NULL DEFAULT '',
    "titleLine1En" TEXT NOT NULL DEFAULT '',
    "titleLine1Pt" TEXT NOT NULL DEFAULT '',
    "titleLine2En" TEXT NOT NULL DEFAULT '',
    "titleLine2Pt" TEXT NOT NULL DEFAULT '',
    "subtitleEn" TEXT NOT NULL DEFAULT '',
    "subtitlePt" TEXT NOT NULL DEFAULT '',
    "ctaLabelEn" TEXT NOT NULL DEFAULT '',
    "ctaLabelPt" TEXT NOT NULL DEFAULT '',
    "ctaHref" TEXT NOT NULL DEFAULT '/colours',
    "imageAltEn" TEXT NOT NULL DEFAULT '',
    "imageAltPt" TEXT NOT NULL DEFAULT '',
    "imageMobileUrl" TEXT,
    "imageTabletUrl" TEXT,
    "imageDesktopUrl" TEXT,
    "showBadge" BOOLEAN NOT NULL DEFAULT true,
    "badgeImageUrl" TEXT,
    "badgeAltEn" TEXT NOT NULL DEFAULT '',
    "badgeAltPt" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT,

    CONSTRAINT "HomeHeroCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HomeHeroCampaign_previewToken_key" ON "HomeHeroCampaign"("previewToken");

-- CreateIndex
CREATE INDEX "HomeHeroCampaign_status_idx" ON "HomeHeroCampaign"("status");

-- CreateIndex
CREATE INDEX "HomeHeroCampaign_publishedAt_idx" ON "HomeHeroCampaign"("publishedAt");
