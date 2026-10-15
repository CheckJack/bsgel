-- AlterTable
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paymentFeeAmount" DECIMAL(10,2);
