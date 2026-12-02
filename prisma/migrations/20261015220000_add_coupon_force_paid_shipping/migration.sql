-- AlterTable
ALTER TABLE "Coupon" ADD COLUMN IF NOT EXISTS "forcePaidShipping" BOOLEAN NOT NULL DEFAULT false;
