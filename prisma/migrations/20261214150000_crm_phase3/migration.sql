-- CreateEnum
CREATE TYPE "CrmCustomFieldType" AS ENUM ('TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT');

-- CreateEnum
CREATE TYPE "CrmComplaintStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "CrmComplaintType" AS ENUM ('COMPLAINT', 'ORDER_ISSUE', 'DAMAGED_PRODUCT', 'TECHNICAL', 'EXCHANGE_RETURN', 'OTHER');

-- CreateTable
CREATE TABLE "CrmCustomFieldDef" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "fieldType" "CrmCustomFieldType" NOT NULL DEFAULT 'TEXT',
    "options" JSONB,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmCustomFieldDef_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmCustomFieldValue" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmCustomFieldValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmPersonAttachment" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "mimeType" TEXT,
    "sizeBytes" INTEGER,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmPersonAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmComplaint" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "type" "CrmComplaintType" NOT NULL DEFAULT 'COMPLAINT',
    "status" "CrmComplaintStatus" NOT NULL DEFAULT 'OPEN',
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "resolution" TEXT,
    "assigneeId" TEXT,
    "createdById" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmComplaint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmAuditLog" (
    "id" TEXT NOT NULL,
    "personId" TEXT,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "summary" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmAutomationSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "vipMinOrders" INTEGER NOT NULL DEFAULT 5,
    "vipMinTotalSpent" DECIMAL(12,2) NOT NULL DEFAULT 500,
    "inactiveAfterDays" INTEGER NOT NULL DEFAULT 180,
    "recoveryFollowUpDays" INTEGER NOT NULL DEFAULT 7,
    "categoryTagRules" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmAutomationSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CrmCustomFieldDef_key_key" ON "CrmCustomFieldDef"("key");
CREATE INDEX "CrmCustomFieldDef_sortOrder_idx" ON "CrmCustomFieldDef"("sortOrder");
CREATE UNIQUE INDEX "CrmCustomFieldValue_personId_fieldId_key" ON "CrmCustomFieldValue"("personId", "fieldId");
CREATE INDEX "CrmCustomFieldValue_fieldId_idx" ON "CrmCustomFieldValue"("fieldId");
CREATE INDEX "CrmPersonAttachment_personId_idx" ON "CrmPersonAttachment"("personId");
CREATE INDEX "CrmPersonAttachment_createdAt_idx" ON "CrmPersonAttachment"("createdAt");
CREATE INDEX "CrmComplaint_personId_idx" ON "CrmComplaint"("personId");
CREATE INDEX "CrmComplaint_status_idx" ON "CrmComplaint"("status");
CREATE INDEX "CrmComplaint_type_idx" ON "CrmComplaint"("type");
CREATE INDEX "CrmComplaint_openedAt_idx" ON "CrmComplaint"("openedAt");
CREATE INDEX "CrmComplaint_assigneeId_idx" ON "CrmComplaint"("assigneeId");
CREATE INDEX "CrmAuditLog_personId_idx" ON "CrmAuditLog"("personId");
CREATE INDEX "CrmAuditLog_actorId_idx" ON "CrmAuditLog"("actorId");
CREATE INDEX "CrmAuditLog_entityType_idx" ON "CrmAuditLog"("entityType");
CREATE INDEX "CrmAuditLog_createdAt_idx" ON "CrmAuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "CrmCustomFieldDef" ADD CONSTRAINT "CrmCustomFieldDef_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmCustomFieldValue" ADD CONSTRAINT "CrmCustomFieldValue_personId_fkey" FOREIGN KEY ("personId") REFERENCES "CrmPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrmCustomFieldValue" ADD CONSTRAINT "CrmCustomFieldValue_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "CrmCustomFieldDef"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrmPersonAttachment" ADD CONSTRAINT "CrmPersonAttachment_personId_fkey" FOREIGN KEY ("personId") REFERENCES "CrmPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrmPersonAttachment" ADD CONSTRAINT "CrmPersonAttachment_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmComplaint" ADD CONSTRAINT "CrmComplaint_personId_fkey" FOREIGN KEY ("personId") REFERENCES "CrmPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrmComplaint" ADD CONSTRAINT "CrmComplaint_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmComplaint" ADD CONSTRAINT "CrmComplaint_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmAuditLog" ADD CONSTRAINT "CrmAuditLog_personId_fkey" FOREIGN KEY ("personId") REFERENCES "CrmPerson"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmAuditLog" ADD CONSTRAINT "CrmAuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "CrmAutomationSettings" ("id", "updatedAt", "createdAt")
VALUES ('default', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
