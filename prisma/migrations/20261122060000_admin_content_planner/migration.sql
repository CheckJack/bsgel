-- CreateEnum
CREATE TYPE "ContentPostStatus" AS ENUM ('DRAFT', 'AWAITING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'SCHEDULED', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "ContentPlatform" AS ENUM ('QUORA_DIGEST', 'REDDIT', 'THREADS', 'INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'TWITTER', 'YOUTUBE', 'LINKEDIN');

-- CreateEnum
CREATE TYPE "ContentMediaKind" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "ContentReviewAction" AS ENUM ('SUBMIT', 'APPROVE', 'REQUEST_CHANGES', 'SCHEDULE', 'PUBLISH', 'REOPEN');

-- CreateTable
CREATE TABLE "ContentPost" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "caption" TEXT,
    "internalNotes" TEXT,
    "status" "ContentPostStatus" NOT NULL DEFAULT 'DRAFT',
    "plannedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "assigneeId" TEXT,
    "reviewerId" TEXT,
    "calendarEventId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentPostPlatform" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "platform" "ContentPlatform" NOT NULL,
    "caption" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ContentPostPlatform_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentPostMedia" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "fileName" TEXT,
    "mimeType" TEXT,
    "kind" "ContentMediaKind" NOT NULL,
    "size" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentPostMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentPostReview" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" "ContentReviewAction" NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentPostReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContentPost_calendarEventId_key" ON "ContentPost"("calendarEventId");

-- CreateIndex
CREATE INDEX "ContentPost_status_idx" ON "ContentPost"("status");

-- CreateIndex
CREATE INDEX "ContentPost_plannedAt_idx" ON "ContentPost"("plannedAt");

-- CreateIndex
CREATE INDEX "ContentPost_createdById_idx" ON "ContentPost"("createdById");

-- CreateIndex
CREATE INDEX "ContentPost_assigneeId_idx" ON "ContentPost"("assigneeId");

-- CreateIndex
CREATE INDEX "ContentPost_reviewerId_idx" ON "ContentPost"("reviewerId");

-- CreateIndex
CREATE INDEX "ContentPost_status_plannedAt_idx" ON "ContentPost"("status", "plannedAt");

-- CreateIndex
CREATE INDEX "ContentPostPlatform_platform_idx" ON "ContentPostPlatform"("platform");

-- CreateIndex
CREATE UNIQUE INDEX "ContentPostPlatform_postId_platform_key" ON "ContentPostPlatform"("postId", "platform");

-- CreateIndex
CREATE INDEX "ContentPostMedia_postId_sortOrder_idx" ON "ContentPostMedia"("postId", "sortOrder");

-- CreateIndex
CREATE INDEX "ContentPostReview_postId_createdAt_idx" ON "ContentPostReview"("postId", "createdAt");

-- CreateIndex
CREATE INDEX "ContentPostReview_actorId_idx" ON "ContentPostReview"("actorId");

-- AddForeignKey
ALTER TABLE "ContentPost" ADD CONSTRAINT "ContentPost_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentPost" ADD CONSTRAINT "ContentPost_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentPost" ADD CONSTRAINT "ContentPost_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentPost" ADD CONSTRAINT "ContentPost_calendarEventId_fkey" FOREIGN KEY ("calendarEventId") REFERENCES "AdminCalendarEvent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentPostPlatform" ADD CONSTRAINT "ContentPostPlatform_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ContentPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentPostMedia" ADD CONSTRAINT "ContentPostMedia_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ContentPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentPostReview" ADD CONSTRAINT "ContentPostReview_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ContentPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentPostReview" ADD CONSTRAINT "ContentPostReview_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
