-- CreateEnum
CREATE TYPE "AdminNoteVisibility" AS ENUM ('PRIVATE', 'PUBLIC');

-- CreateTable
CREATE TABLE "AdminNote" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'Untitled note',
    "content" TEXT NOT NULL DEFAULT '',
    "visibility" "AdminNoteVisibility" NOT NULL DEFAULT 'PRIVATE',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminNoteAttachment" (
    "id" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "AdminResourceType" NOT NULL,
    "url" TEXT NOT NULL,
    "mimeType" TEXT,
    "size" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminNoteAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminNote_visibility_idx" ON "AdminNote"("visibility");
CREATE INDEX "AdminNote_createdById_idx" ON "AdminNote"("createdById");
CREATE INDEX "AdminNote_updatedAt_idx" ON "AdminNote"("updatedAt");
CREATE INDEX "AdminNote_title_idx" ON "AdminNote"("title");
CREATE INDEX "AdminNoteAttachment_noteId_idx" ON "AdminNoteAttachment"("noteId");
CREATE INDEX "AdminNoteAttachment_type_idx" ON "AdminNoteAttachment"("type");

-- AddForeignKey
ALTER TABLE "AdminNote" ADD CONSTRAINT "AdminNote_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AdminNote" ADD CONSTRAINT "AdminNote_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AdminNoteAttachment" ADD CONSTRAINT "AdminNoteAttachment_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "AdminNote"("id") ON DELETE CASCADE ON UPDATE CASCADE;
