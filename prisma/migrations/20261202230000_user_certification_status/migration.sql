-- Explicit certification review status (do not infer from certificateUrl).
CREATE TYPE "CertificationStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE "User"
ADD COLUMN "certificationStatus" "CertificationStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN "certificationReviewedAt" TIMESTAMP(3),
ADD COLUMN "certificationReviewedById" TEXT;

-- Backfill from legacy rules (order matters).
-- 1) File present => PENDING (includes current waiting clients).
UPDATE "User"
SET "certificationStatus" = 'PENDING'
WHERE "certificateUrl" IS NOT NULL
  AND TRIM("certificateUrl") <> '';

-- 2) Refusal reason, and not pending => REJECTED
UPDATE "User"
SET "certificationStatus" = 'REJECTED'
WHERE "certificationStatus" = 'NONE'
  AND "certificationRejectionReason" IS NOT NULL
  AND TRIM("certificationRejectionReason") <> '';

-- 3) Non-system certification linked, no pending file signal left => APPROVED
UPDATE "User" u
SET "certificationStatus" = 'APPROVED'
FROM "Certification" c
WHERE u."certificationStatus" = 'NONE'
  AND u."certificationId" = c.id
  AND c."isSystem" = false;

CREATE INDEX "User_certificationStatus_idx" ON "User"("certificationStatus");

ALTER TABLE "User"
ADD CONSTRAINT "User_certificationReviewedById_fkey"
FOREIGN KEY ("certificationReviewedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
