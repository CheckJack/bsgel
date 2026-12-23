-- CreateTable
CREATE TABLE "BioExperienceEnrollment" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "profession" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BioExperienceEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BioExperienceEnrollment_email_idx" ON "BioExperienceEnrollment"("email");

-- CreateIndex
CREATE INDEX "BioExperienceEnrollment_createdAt_idx" ON "BioExperienceEnrollment"("createdAt");

-- CreateIndex
CREATE INDEX "BioExperienceEnrollment_status_idx" ON "BioExperienceEnrollment"("status");
