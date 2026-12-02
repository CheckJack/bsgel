-- AlterTable
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "hiddenByCustomerAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ChatMessage_hiddenByCustomerAt_idx" ON "ChatMessage"("hiddenByCustomerAt");
