-- Additive: product COGS + expenses + monthly financial goals (admin financials)

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "costPrice" DECIMAL(10,2);

DO $$ BEGIN
  CREATE TYPE "ExpenseCategory" AS ENUM (
    'PRODUCT_PURCHASE',
    'ADVERTISING',
    'DELIVERY_PACKAGING',
    'SOFTWARE',
    'SALARIES',
    'RENT',
    'OTHER'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "FinancialGoalMetric" AS ENUM (
    'NET_SALES',
    'PRODUCT_SALES',
    'TRAINING_SALES',
    'PAYMENTS_RECEIVED',
    'GROSS_PROFIT'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "Expense" (
  "id" TEXT NOT NULL,
  "category" "ExpenseCategory" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "description" TEXT,
  "vendor" TEXT,
  "incurredAt" TIMESTAMP(3) NOT NULL,
  "notes" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "FinancialGoal" (
  "id" TEXT NOT NULL,
  "metric" "FinancialGoalMetric" NOT NULL,
  "label" TEXT,
  "target" DECIMAL(12,2) NOT NULL,
  "year" INTEGER NOT NULL,
  "month" INTEGER NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FinancialGoal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Expense_incurredAt_idx" ON "Expense"("incurredAt");
CREATE INDEX IF NOT EXISTS "Expense_category_idx" ON "Expense"("category");
CREATE INDEX IF NOT EXISTS "Expense_createdById_idx" ON "Expense"("createdById");

CREATE INDEX IF NOT EXISTS "FinancialGoal_year_month_idx" ON "FinancialGoal"("year", "month");
CREATE INDEX IF NOT EXISTS "FinancialGoal_createdById_idx" ON "FinancialGoal"("createdById");

DO $$ BEGIN
  ALTER TABLE "Expense"
    ADD CONSTRAINT "Expense_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "FinancialGoal"
    ADD CONSTRAINT "FinancialGoal_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "FinancialGoal"
    ADD CONSTRAINT "FinancialGoal_metric_year_month_key"
    UNIQUE ("metric", "year", "month");
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
