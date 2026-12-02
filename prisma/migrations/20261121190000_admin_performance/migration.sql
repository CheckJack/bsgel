-- Admin Performance dashboard: goals + manual social/ads metrics (additive)

DO $$ BEGIN
  CREATE TYPE "PerformanceGoalCategory" AS ENUM (
    'SALES', 'TRAINING', 'PAID_ADS', 'SEO', 'CONTENT', 'SOCIAL', 'OTHER'
  );
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "PerformanceGoalStatus" AS ENUM (
    'ON_TRACK', 'AT_RISK', 'MISSED', 'COMPLETED'
  );
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "PerformanceMetricChannel" AS ENUM (
    'INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'LINKEDIN', 'QUORA', 'THREADS',
    'TWITTER', 'GOOGLE_ADS', 'META_ADS', 'OTHER'
  );
EXCEPTION WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "PerformanceGoal" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" "PerformanceGoalCategory" NOT NULL DEFAULT 'OTHER',
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3) NOT NULL,
  "ownerId" TEXT,
  "targetValue" DECIMAL(14,2) NOT NULL,
  "currentValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "unit" TEXT NOT NULL DEFAULT 'EUR',
  "connectedSources" JSONB NOT NULL DEFAULT '[]',
  "statusOverride" "PerformanceGoalStatus",
  "notes" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PerformanceGoal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PerformanceGoal_category_idx" ON "PerformanceGoal"("category");
CREATE INDEX IF NOT EXISTS "PerformanceGoal_startDate_endDate_idx" ON "PerformanceGoal"("startDate", "endDate");
CREATE INDEX IF NOT EXISTS "PerformanceGoal_ownerId_idx" ON "PerformanceGoal"("ownerId");
CREATE INDEX IF NOT EXISTS "PerformanceGoal_endDate_idx" ON "PerformanceGoal"("endDate");
CREATE INDEX IF NOT EXISTS "PerformanceGoal_createdById_idx" ON "PerformanceGoal"("createdById");

DO $$ BEGIN
  ALTER TABLE "PerformanceGoal"
    ADD CONSTRAINT "PerformanceGoal_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "PerformanceGoal"
    ADD CONSTRAINT "PerformanceGoal_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "PerformanceManualMetric" (
  "id" TEXT NOT NULL,
  "channel" "PerformanceMetricChannel" NOT NULL,
  "metricKey" TEXT NOT NULL,
  "value" DECIMAL(14,2) NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "notes" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PerformanceManualMetric_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PerformanceManualMetric_channel_idx" ON "PerformanceManualMetric"("channel");
CREATE INDEX IF NOT EXISTS "PerformanceManualMetric_metricKey_idx" ON "PerformanceManualMetric"("metricKey");
CREATE INDEX IF NOT EXISTS "PerformanceManualMetric_periodStart_periodEnd_idx" ON "PerformanceManualMetric"("periodStart", "periodEnd");
CREATE INDEX IF NOT EXISTS "PerformanceManualMetric_channel_periodStart_idx" ON "PerformanceManualMetric"("channel", "periodStart");
CREATE INDEX IF NOT EXISTS "PerformanceManualMetric_createdById_idx" ON "PerformanceManualMetric"("createdById");

DO $$ BEGIN
  ALTER TABLE "PerformanceManualMetric"
    ADD CONSTRAINT "PerformanceManualMetric_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
