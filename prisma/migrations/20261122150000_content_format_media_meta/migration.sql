-- CreateEnum
CREATE TYPE "ContentPostFormat" AS ENUM ('FEED', 'REEL', 'STORY', 'CAROUSEL', 'POST', 'VIDEO', 'PHOTO_CAROUSEL', 'SHORT', 'TEXT', 'IMAGE', 'GALLERY', 'QA');

-- AlterTable
ALTER TABLE "ContentPostPlatform" ADD COLUMN "format" "ContentPostFormat";

-- AlterTable
ALTER TABLE "ContentPostMedia" ADD COLUMN "width" INTEGER,
ADD COLUMN "height" INTEGER,
ADD COLUMN "durationMs" INTEGER;
