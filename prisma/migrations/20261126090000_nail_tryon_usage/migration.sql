-- Nail try-on usage log (global daily quota + cost tracking)
CREATE TABLE "NailTryOnUsage" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "productSlug" TEXT,
    "productName" TEXT,
    "model" TEXT,
    "costEur" DECIMAL(10,4) NOT NULL DEFAULT 0.03,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NailTryOnUsage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "NailTryOnUsage_createdAt_idx" ON "NailTryOnUsage"("createdAt");
CREATE INDEX "NailTryOnUsage_userId_createdAt_idx" ON "NailTryOnUsage"("userId", "createdAt");

ALTER TABLE "NailTryOnUsage" ADD CONSTRAINT "NailTryOnUsage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
