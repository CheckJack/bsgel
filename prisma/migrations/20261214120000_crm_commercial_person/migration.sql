-- CreateEnum
CREATE TYPE "CrmClientType" AS ENUM ('FINAL', 'PROFESSIONAL');

-- CreateEnum
CREATE TYPE "CrmCommercialStatus" AS ENUM ('POTENTIAL', 'NURTURING', 'ACTIVE', 'INACTIVE', 'VIP', 'LOST');

-- CreateEnum
CREATE TYPE "CrmLeadStage" AS ENUM ('NEW_LEAD', 'NOT_CONTACTED', 'FIRST_CONTACT', 'INTEREST_SHOWN', 'CATALOGUE_SENT', 'PRICE_LIST_SENT', 'NEGOTIATING', 'AWAITING_DECISION', 'FIRST_ORDER', 'LOST');

-- CreateEnum
CREATE TYPE "CrmPersonOrigin" AS ENUM ('ONLINE_SHOP', 'INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'GOOGLE', 'FAIR_EVENT', 'TRAINING', 'REFERRAL', 'DIRECT', 'OTHER');

-- CreateEnum
CREATE TYPE "CrmCommercialPotential" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH');

-- CreateEnum
CREATE TYPE "CrmTagGroup" AS ENUM ('GEO', 'PROFESSION', 'INTEREST', 'COMMERCIAL', 'RELATIONSHIP');

-- CreateEnum
CREATE TYPE "CrmFollowUpType" AS ENUM ('CALL', 'EMAIL', 'WHATSAPP', 'SEND_CATALOGUE', 'SEND_PRICE_LIST', 'SEND_SAMPLES', 'PRESENT_NEW_PRODUCTS', 'PRESENT_NEWS', 'PRESENT_TRAINING', 'FOLLOW_ORDER', 'FOLLOW_COMPLAINT', 'RECOVER_CLIENT', 'OTHER');

-- CreateEnum
CREATE TYPE "CrmFollowUpStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'POSTPONED', 'CANCELLED', 'AWAITING_REPLY');

-- CreateEnum
CREATE TYPE "CrmFollowUpPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH');

-- CreateEnum
CREATE TYPE "CrmPersonEventType" AS ENUM ('NOTE', 'FOLLOW_UP_CREATED', 'FOLLOW_UP_DONE', 'STAGE_CHANGED', 'STATUS_CHANGED', 'ORDER', 'TAG', 'SYSTEM');

-- AlterTable
ALTER TABLE "CrmTag" ADD COLUMN "group" "CrmTagGroup" NOT NULL DEFAULT 'COMMERCIAL';

-- CreateTable
CREATE TABLE "CrmPerson" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "fullName" TEXT NOT NULL,
    "companyName" TEXT,
    "vatNumber" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "mobile" TEXT,
    "address" TEXT,
    "postalCode" TEXT,
    "city" TEXT,
    "district" TEXT,
    "country" TEXT NOT NULL DEFAULT 'PT',
    "birthDate" TIMESTAMP(3),
    "origin" "CrmPersonOrigin",
    "clientType" "CrmClientType" NOT NULL DEFAULT 'FINAL',
    "commercialStatus" "CrmCommercialStatus" NOT NULL DEFAULT 'POTENTIAL',
    "leadStage" "CrmLeadStage",
    "commercialPotential" "CrmCommercialPotential",
    "ownerId" TEXT,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmPerson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmFollowUp" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "type" "CrmFollowUpType" NOT NULL DEFAULT 'OTHER',
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "priority" "CrmFollowUpPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "CrmFollowUpStatus" NOT NULL DEFAULT 'TODO',
    "assigneeId" TEXT,
    "createdById" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmFollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmPersonNote" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmPersonNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmPersonEvent" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "type" "CrmPersonEventType" NOT NULL DEFAULT 'SYSTEM',
    "title" TEXT,
    "body" TEXT NOT NULL,
    "meta" JSONB,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmPersonEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmTagOnPerson" (
    "personId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmTagOnPerson_pkey" PRIMARY KEY ("personId","tagId")
);

-- CreateIndex
CREATE UNIQUE INDEX "CrmPerson_userId_key" ON "CrmPerson"("userId");

-- CreateIndex
CREATE INDEX "CrmPerson_fullName_idx" ON "CrmPerson"("fullName");

-- CreateIndex
CREATE INDEX "CrmPerson_email_idx" ON "CrmPerson"("email");

-- CreateIndex
CREATE INDEX "CrmPerson_phone_idx" ON "CrmPerson"("phone");

-- CreateIndex
CREATE INDEX "CrmPerson_mobile_idx" ON "CrmPerson"("mobile");

-- CreateIndex
CREATE INDEX "CrmPerson_city_idx" ON "CrmPerson"("city");

-- CreateIndex
CREATE INDEX "CrmPerson_district_idx" ON "CrmPerson"("district");

-- CreateIndex
CREATE INDEX "CrmPerson_clientType_idx" ON "CrmPerson"("clientType");

-- CreateIndex
CREATE INDEX "CrmPerson_commercialStatus_idx" ON "CrmPerson"("commercialStatus");

-- CreateIndex
CREATE INDEX "CrmPerson_leadStage_idx" ON "CrmPerson"("leadStage");

-- CreateIndex
CREATE INDEX "CrmPerson_ownerId_idx" ON "CrmPerson"("ownerId");

-- CreateIndex
CREATE INDEX "CrmPerson_updatedAt_idx" ON "CrmPerson"("updatedAt");

-- CreateIndex
CREATE INDEX "CrmPerson_commercialStatus_leadStage_idx" ON "CrmPerson"("commercialStatus", "leadStage");

-- CreateIndex
CREATE INDEX "CrmFollowUp_personId_idx" ON "CrmFollowUp"("personId");

-- CreateIndex
CREATE INDEX "CrmFollowUp_scheduledAt_idx" ON "CrmFollowUp"("scheduledAt");

-- CreateIndex
CREATE INDEX "CrmFollowUp_status_idx" ON "CrmFollowUp"("status");

-- CreateIndex
CREATE INDEX "CrmFollowUp_priority_idx" ON "CrmFollowUp"("priority");

-- CreateIndex
CREATE INDEX "CrmFollowUp_assigneeId_idx" ON "CrmFollowUp"("assigneeId");

-- CreateIndex
CREATE INDEX "CrmFollowUp_status_scheduledAt_idx" ON "CrmFollowUp"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "CrmPersonNote_personId_idx" ON "CrmPersonNote"("personId");

-- CreateIndex
CREATE INDEX "CrmPersonNote_createdAt_idx" ON "CrmPersonNote"("createdAt");

-- CreateIndex
CREATE INDEX "CrmPersonEvent_personId_idx" ON "CrmPersonEvent"("personId");

-- CreateIndex
CREATE INDEX "CrmPersonEvent_type_idx" ON "CrmPersonEvent"("type");

-- CreateIndex
CREATE INDEX "CrmPersonEvent_createdAt_idx" ON "CrmPersonEvent"("createdAt");

-- CreateIndex
CREATE INDEX "CrmTagOnPerson_tagId_idx" ON "CrmTagOnPerson"("tagId");

-- CreateIndex
CREATE INDEX "CrmTag_group_idx" ON "CrmTag"("group");

-- AddForeignKey
ALTER TABLE "CrmPerson" ADD CONSTRAINT "CrmPerson_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmPerson" ADD CONSTRAINT "CrmPerson_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmFollowUp" ADD CONSTRAINT "CrmFollowUp_personId_fkey" FOREIGN KEY ("personId") REFERENCES "CrmPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmFollowUp" ADD CONSTRAINT "CrmFollowUp_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmFollowUp" ADD CONSTRAINT "CrmFollowUp_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmPersonNote" ADD CONSTRAINT "CrmPersonNote_personId_fkey" FOREIGN KEY ("personId") REFERENCES "CrmPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmPersonNote" ADD CONSTRAINT "CrmPersonNote_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmPersonEvent" ADD CONSTRAINT "CrmPersonEvent_personId_fkey" FOREIGN KEY ("personId") REFERENCES "CrmPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmPersonEvent" ADD CONSTRAINT "CrmPersonEvent_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmTagOnPerson" ADD CONSTRAINT "CrmTagOnPerson_personId_fkey" FOREIGN KEY ("personId") REFERENCES "CrmPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmTagOnPerson" ADD CONSTRAINT "CrmTagOnPerson_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "CrmTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
