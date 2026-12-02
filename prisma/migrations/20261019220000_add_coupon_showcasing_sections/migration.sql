-- AlterTable
ALTER TABLE "Coupon" ADD COLUMN IF NOT EXISTS "includedShowcasingSections" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Coupon" ADD COLUMN IF NOT EXISTS "excludedShowcasingSections" TEXT[] DEFAULT ARRAY[]::TEXT[];
