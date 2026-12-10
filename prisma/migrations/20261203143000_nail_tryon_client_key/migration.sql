-- Per-visitor key for guest + logged-in nail try-on daily limits
ALTER TABLE "NailTryOnUsage" ADD COLUMN IF NOT EXISTS "clientKey" TEXT;

CREATE INDEX IF NOT EXISTS "NailTryOnUsage_clientKey_createdAt_idx"
  ON "NailTryOnUsage"("clientKey", "createdAt");
