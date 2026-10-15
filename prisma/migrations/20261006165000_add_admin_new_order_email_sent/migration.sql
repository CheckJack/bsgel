-- AlterTable
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "adminNewOrderEmailSentAt" TIMESTAMP(3);
