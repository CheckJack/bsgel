-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "CrmCompanyType" AS ENUM ('SALON', 'DISTRIBUTOR', 'SCHOOL', 'PARTNER', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "CrmLeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'UNQUALIFIED', 'CONVERTED', 'LOST');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "CrmDealStage" AS ENUM ('NEW', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "CrmActivityType" AS ENUM ('NOTE', 'CALL', 'EMAIL', 'MEETING', 'TASK', 'SYSTEM');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "CrmSegmentEntity" AS ENUM ('COMPANY', 'CONTACT', 'LEAD', 'DEAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "CrmCompany" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "legalName" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "website" TEXT,
  "vatNumber" TEXT,
  "address" TEXT,
  "city" TEXT,
  "postalCode" TEXT,
  "country" TEXT DEFAULT 'PT',
  "type" "CrmCompanyType" NOT NULL DEFAULT 'SALON',
  "isBioDiamond" BOOLEAN NOT NULL DEFAULT false,
  "ownerId" TEXT,
  "salonId" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmCompany_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CrmContact" (
  "id" TEXT NOT NULL,
  "firstName" TEXT NOT NULL,
  "lastName" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "jobTitle" TEXT,
  "companyId" TEXT,
  "userId" TEXT,
  "ownerId" TEXT,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmContact_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CrmLead" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "status" "CrmLeadStatus" NOT NULL DEFAULT 'NEW',
  "source" TEXT,
  "score" INTEGER NOT NULL DEFAULT 0,
  "estimatedValue" DECIMAL(12,2),
  "companyId" TEXT,
  "contactId" TEXT,
  "ownerId" TEXT,
  "notes" TEXT,
  "convertedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmLead_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CrmDeal" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "stage" "CrmDealStage" NOT NULL DEFAULT 'NEW',
  "value" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL DEFAULT 'EUR',
  "companyId" TEXT,
  "contactId" TEXT,
  "leadId" TEXT,
  "ownerId" TEXT,
  "expectedCloseAt" TIMESTAMP(3),
  "closedAt" TIMESTAMP(3),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmDeal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CrmActivity" (
  "id" TEXT NOT NULL,
  "type" "CrmActivityType" NOT NULL DEFAULT 'NOTE',
  "title" TEXT,
  "body" TEXT NOT NULL,
  "companyId" TEXT,
  "contactId" TEXT,
  "leadId" TEXT,
  "dealId" TEXT,
  "createdById" TEXT,
  "dueAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmActivity_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CrmTag" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "color" TEXT NOT NULL DEFAULT '#857D71',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmTag_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CrmTagOnCompany" (
  "companyId" TEXT NOT NULL,
  "tagId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmTagOnCompany_pkey" PRIMARY KEY ("companyId","tagId")
);

CREATE TABLE IF NOT EXISTS "CrmTagOnContact" (
  "contactId" TEXT NOT NULL,
  "tagId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmTagOnContact_pkey" PRIMARY KEY ("contactId","tagId")
);

CREATE TABLE IF NOT EXISTS "CrmSegment" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "entityType" "CrmSegmentEntity" NOT NULL,
  "rules" JSONB NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmSegment_pkey" PRIMARY KEY ("id")
);

-- Unique
CREATE UNIQUE INDEX IF NOT EXISTS "CrmCompany_salonId_key" ON "CrmCompany"("salonId");
CREATE UNIQUE INDEX IF NOT EXISTS "CrmContact_userId_key" ON "CrmContact"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "CrmTag_name_key" ON "CrmTag"("name");

-- Indexes
CREATE INDEX IF NOT EXISTS "CrmCompany_name_idx" ON "CrmCompany"("name");
CREATE INDEX IF NOT EXISTS "CrmCompany_email_idx" ON "CrmCompany"("email");
CREATE INDEX IF NOT EXISTS "CrmCompany_city_idx" ON "CrmCompany"("city");
CREATE INDEX IF NOT EXISTS "CrmCompany_type_idx" ON "CrmCompany"("type");
CREATE INDEX IF NOT EXISTS "CrmCompany_ownerId_idx" ON "CrmCompany"("ownerId");
CREATE INDEX IF NOT EXISTS "CrmCompany_isBioDiamond_idx" ON "CrmCompany"("isBioDiamond");
CREATE INDEX IF NOT EXISTS "CrmCompany_updatedAt_idx" ON "CrmCompany"("updatedAt");

CREATE INDEX IF NOT EXISTS "CrmContact_firstName_idx" ON "CrmContact"("firstName");
CREATE INDEX IF NOT EXISTS "CrmContact_lastName_idx" ON "CrmContact"("lastName");
CREATE INDEX IF NOT EXISTS "CrmContact_email_idx" ON "CrmContact"("email");
CREATE INDEX IF NOT EXISTS "CrmContact_companyId_idx" ON "CrmContact"("companyId");
CREATE INDEX IF NOT EXISTS "CrmContact_ownerId_idx" ON "CrmContact"("ownerId");
CREATE INDEX IF NOT EXISTS "CrmContact_updatedAt_idx" ON "CrmContact"("updatedAt");

CREATE INDEX IF NOT EXISTS "CrmLead_status_idx" ON "CrmLead"("status");
CREATE INDEX IF NOT EXISTS "CrmLead_source_idx" ON "CrmLead"("source");
CREATE INDEX IF NOT EXISTS "CrmLead_companyId_idx" ON "CrmLead"("companyId");
CREATE INDEX IF NOT EXISTS "CrmLead_contactId_idx" ON "CrmLead"("contactId");
CREATE INDEX IF NOT EXISTS "CrmLead_ownerId_idx" ON "CrmLead"("ownerId");
CREATE INDEX IF NOT EXISTS "CrmLead_updatedAt_idx" ON "CrmLead"("updatedAt");

CREATE INDEX IF NOT EXISTS "CrmDeal_stage_idx" ON "CrmDeal"("stage");
CREATE INDEX IF NOT EXISTS "CrmDeal_companyId_idx" ON "CrmDeal"("companyId");
CREATE INDEX IF NOT EXISTS "CrmDeal_contactId_idx" ON "CrmDeal"("contactId");
CREATE INDEX IF NOT EXISTS "CrmDeal_leadId_idx" ON "CrmDeal"("leadId");
CREATE INDEX IF NOT EXISTS "CrmDeal_ownerId_idx" ON "CrmDeal"("ownerId");
CREATE INDEX IF NOT EXISTS "CrmDeal_expectedCloseAt_idx" ON "CrmDeal"("expectedCloseAt");
CREATE INDEX IF NOT EXISTS "CrmDeal_updatedAt_idx" ON "CrmDeal"("updatedAt");

CREATE INDEX IF NOT EXISTS "CrmActivity_type_idx" ON "CrmActivity"("type");
CREATE INDEX IF NOT EXISTS "CrmActivity_companyId_idx" ON "CrmActivity"("companyId");
CREATE INDEX IF NOT EXISTS "CrmActivity_contactId_idx" ON "CrmActivity"("contactId");
CREATE INDEX IF NOT EXISTS "CrmActivity_leadId_idx" ON "CrmActivity"("leadId");
CREATE INDEX IF NOT EXISTS "CrmActivity_dealId_idx" ON "CrmActivity"("dealId");
CREATE INDEX IF NOT EXISTS "CrmActivity_createdById_idx" ON "CrmActivity"("createdById");
CREATE INDEX IF NOT EXISTS "CrmActivity_createdAt_idx" ON "CrmActivity"("createdAt");

CREATE INDEX IF NOT EXISTS "CrmTag_name_idx" ON "CrmTag"("name");
CREATE INDEX IF NOT EXISTS "CrmTagOnCompany_tagId_idx" ON "CrmTagOnCompany"("tagId");
CREATE INDEX IF NOT EXISTS "CrmTagOnContact_tagId_idx" ON "CrmTagOnContact"("tagId");
CREATE INDEX IF NOT EXISTS "CrmSegment_entityType_idx" ON "CrmSegment"("entityType");
CREATE INDEX IF NOT EXISTS "CrmSegment_createdById_idx" ON "CrmSegment"("createdById");
CREATE INDEX IF NOT EXISTS "CrmSegment_updatedAt_idx" ON "CrmSegment"("updatedAt");

-- FKs
DO $$ BEGIN
  ALTER TABLE "CrmCompany" ADD CONSTRAINT "CrmCompany_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmCompany" ADD CONSTRAINT "CrmCompany_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CrmContact" ADD CONSTRAINT "CrmContact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "CrmCompany"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmContact" ADD CONSTRAINT "CrmContact_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmContact" ADD CONSTRAINT "CrmContact_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "CrmCompany"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "CrmContact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CrmDeal" ADD CONSTRAINT "CrmDeal_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "CrmCompany"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmDeal" ADD CONSTRAINT "CrmDeal_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "CrmContact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmDeal" ADD CONSTRAINT "CrmDeal_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "CrmLead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmDeal" ADD CONSTRAINT "CrmDeal_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "CrmCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "CrmContact"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "CrmDeal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CrmTagOnCompany" ADD CONSTRAINT "CrmTagOnCompany_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "CrmCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmTagOnCompany" ADD CONSTRAINT "CrmTagOnCompany_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "CrmTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmTagOnContact" ADD CONSTRAINT "CrmTagOnContact_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "CrmContact"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "CrmTagOnContact" ADD CONSTRAINT "CrmTagOnContact_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "CrmTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CrmSegment" ADD CONSTRAINT "CrmSegment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
