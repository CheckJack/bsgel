-- Contact-form tickets: channel, guest identity, nullable userId, new subjects

DO $$ BEGIN
  CREATE TYPE "ChatTicketChannel" AS ENUM ('CHAT', 'CONTACT');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'ChatTicketSubject' AND e.enumlabel = 'MARKETING_PRESS'
  ) THEN
    ALTER TYPE "ChatTicketSubject" ADD VALUE 'MARKETING_PRESS';
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'ChatTicketSubject' AND e.enumlabel = 'COLLABORATIONS'
  ) THEN
    ALTER TYPE "ChatTicketSubject" ADD VALUE 'COLLABORATIONS';
  END IF;
END $$;

ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "channel" "ChatTicketChannel" NOT NULL DEFAULT 'CHAT';
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "guestName" TEXT;
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "guestEmail" TEXT;

ALTER TABLE "ChatMessage" ALTER COLUMN "userId" DROP NOT NULL;

CREATE INDEX IF NOT EXISTS "ChatMessage_channel_idx" ON "ChatMessage"("channel");
CREATE INDEX IF NOT EXISTS "ChatMessage_guestEmail_idx" ON "ChatMessage"("guestEmail");
CREATE INDEX IF NOT EXISTS "ChatMessage_status_channel_idx" ON "ChatMessage"("status", "channel");
