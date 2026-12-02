-- CreateEnum
CREATE TYPE "PurchaseAccess" AS ENUM ('FOLLOW_CATEGORY', 'OPEN', 'REQUIRE_CERTIFICATION');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "purchaseAccess" "PurchaseAccess" NOT NULL DEFAULT 'FOLLOW_CATEGORY';

-- Mini Kit temporary hardcode → permanent OPEN flag
UPDATE "Product" SET "purchaseAccess" = 'OPEN' WHERE id = 'kitpromo';
