-- AlterTable Blog: additive nullable fields only (no data loss)
ALTER TABLE "Blog" ADD COLUMN IF NOT EXISTS "imageAlt" TEXT;
ALTER TABLE "Blog" ADD COLUMN IF NOT EXISTS "heroImageAlt" TEXT;
ALTER TABLE "Blog" ADD COLUMN IF NOT EXISTS "seoTitle" TEXT;
ALTER TABLE "Blog" ADD COLUMN IF NOT EXISTS "seoDescription" TEXT;
ALTER TABLE "Blog" ADD COLUMN IF NOT EXISTS "scheduledFor" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Blog_scheduledFor_idx" ON "Blog"("scheduledFor");
