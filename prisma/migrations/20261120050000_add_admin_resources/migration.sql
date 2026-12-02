-- CreateEnum
CREATE TYPE "AdminResourceType" AS ENUM ('LINK', 'FILE', 'MEDIA');

-- CreateTable
CREATE TABLE "AdminResourceCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminResourceCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminResource" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "AdminResourceType" NOT NULL,
    "url" TEXT,
    "mimeType" TEXT,
    "size" INTEGER,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminResource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminResourceCategoryAssignment" (
    "resourceId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,

    CONSTRAINT "AdminResourceCategoryAssignment_pkey" PRIMARY KEY ("resourceId","categoryId")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminResourceCategory_name_key" ON "AdminResourceCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "AdminResourceCategory_slug_key" ON "AdminResourceCategory"("slug");

-- CreateIndex
CREATE INDEX "AdminResourceCategory_name_idx" ON "AdminResourceCategory"("name");

-- CreateIndex
CREATE INDEX "AdminResource_type_idx" ON "AdminResource"("type");

-- CreateIndex
CREATE INDEX "AdminResource_createdAt_idx" ON "AdminResource"("createdAt");

-- CreateIndex
CREATE INDEX "AdminResource_name_idx" ON "AdminResource"("name");

-- CreateIndex
CREATE INDEX "AdminResource_createdById_idx" ON "AdminResource"("createdById");

-- CreateIndex
CREATE INDEX "AdminResourceCategoryAssignment_categoryId_idx" ON "AdminResourceCategoryAssignment"("categoryId");

-- AddForeignKey
ALTER TABLE "AdminResource" ADD CONSTRAINT "AdminResource_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminResourceCategoryAssignment" ADD CONSTRAINT "AdminResourceCategoryAssignment_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "AdminResource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminResourceCategoryAssignment" ADD CONSTRAINT "AdminResourceCategoryAssignment_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "AdminResourceCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
