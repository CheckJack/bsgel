-- CreateTable
CREATE TABLE "ChatReply" (
    "id" TEXT NOT NULL,
    "chatMessageId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatReply_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChatReply_chatMessageId_idx" ON "ChatReply"("chatMessageId");

-- CreateIndex
CREATE INDEX "ChatReply_createdAt_idx" ON "ChatReply"("createdAt");

-- AddForeignKey
ALTER TABLE "ChatReply" ADD CONSTRAINT "ChatReply_chatMessageId_fkey" FOREIGN KEY ("chatMessageId") REFERENCES "ChatMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill existing single admin responses into ChatReply (stable ids from parent)
INSERT INTO "ChatReply" ("id", "chatMessageId", "body", "createdAt")
SELECT
  "id" || '_r1',
  "id",
  "adminResponse",
  COALESCE("updatedAt", "createdAt", CURRENT_TIMESTAMP)
FROM "ChatMessage"
WHERE "adminResponse" IS NOT NULL
  AND TRIM("adminResponse") <> '';
