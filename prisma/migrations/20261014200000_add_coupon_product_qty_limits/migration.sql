-- AlterTable
ALTER TABLE "Coupon" ADD COLUMN IF NOT EXISTS "includedProductLimits" JSONB;
