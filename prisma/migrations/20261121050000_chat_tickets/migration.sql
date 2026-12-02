-- Additive ticket fields on ChatMessage + reply flags + assignees (no data loss)

DO $$ BEGIN
  CREATE TYPE "ChatTicketSubject" AS ENUM (
    'ORDERS_SHIPPING',
    'TRAININGS_CERTIFICATIONS',
    'ACCOUNTS_BILLING',
    'PRODUCTS_TECHNICAL',
    'PARTNERSHIPS',
    'OTHER'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "ChatTicketStatus" AS ENUM ('OPEN', 'CLOSED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "subject" "ChatTicketSubject" NOT NULL DEFAULT 'OTHER';
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "status" "ChatTicketStatus" NOT NULL DEFAULT 'OPEN';
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP(3);
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "closedById" TEXT;
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "assignedToId" TEXT;

ALTER TABLE "ChatReply" ADD COLUMN IF NOT EXISTS "fromAdmin" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ChatReply" ADD COLUMN IF NOT EXISTS "isSystem" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "ChatTicketAssignee" (
  "id" TEXT NOT NULL,
  "chatMessageId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChatTicketAssignee_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ChatTicketAssignee_chatMessageId_userId_key"
  ON "ChatTicketAssignee"("chatMessageId", "userId");
CREATE INDEX IF NOT EXISTS "ChatTicketAssignee_userId_idx" ON "ChatTicketAssignee"("userId");
CREATE INDEX IF NOT EXISTS "ChatTicketAssignee_chatMessageId_idx" ON "ChatTicketAssignee"("chatMessageId");

CREATE INDEX IF NOT EXISTS "ChatMessage_subject_idx" ON "ChatMessage"("subject");
CREATE INDEX IF NOT EXISTS "ChatMessage_status_idx" ON "ChatMessage"("status");
CREATE INDEX IF NOT EXISTS "ChatMessage_assignedToId_idx" ON "ChatMessage"("assignedToId");
CREATE INDEX IF NOT EXISTS "ChatMessage_status_subject_idx" ON "ChatMessage"("status", "subject");
CREATE INDEX IF NOT EXISTS "ChatMessage_status_assignedToId_idx" ON "ChatMessage"("status", "assignedToId");

DO $$ BEGIN
  ALTER TABLE "ChatMessage"
    ADD CONSTRAINT "ChatMessage_closedById_fkey"
    FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "ChatMessage"
    ADD CONSTRAINT "ChatMessage_assignedToId_fkey"
    FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "ChatTicketAssignee"
    ADD CONSTRAINT "ChatTicketAssignee_chatMessageId_fkey"
    FOREIGN KEY ("chatMessageId") REFERENCES "ChatMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "ChatTicketAssignee"
    ADD CONSTRAINT "ChatTicketAssignee_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
