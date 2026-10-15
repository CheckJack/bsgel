-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "certificationRejectionReason" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "certificationRejectedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "certificationRejectedName" TEXT;
