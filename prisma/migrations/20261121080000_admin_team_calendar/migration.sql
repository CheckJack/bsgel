DO $$ BEGIN
  CREATE TYPE "AdminCalendarEventType" AS ENUM ('MARKETING', 'FINANCE', 'MEETING', 'VACATION', 'TRAINING', 'EVENT', 'LAUNCH');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "AdminCalendarEvent" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "type" "AdminCalendarEventType" NOT NULL DEFAULT 'MEETING',
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "allDay" BOOLEAN NOT NULL DEFAULT false,
  "location" TEXT,
  "linkUrl" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdminCalendarEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AdminCalendarEventAssignee" (
  "eventId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  CONSTRAINT "AdminCalendarEventAssignee_pkey" PRIMARY KEY ("eventId","userId")
);

CREATE INDEX IF NOT EXISTS "AdminCalendarEvent_startsAt_idx" ON "AdminCalendarEvent"("startsAt");
CREATE INDEX IF NOT EXISTS "AdminCalendarEvent_endsAt_idx" ON "AdminCalendarEvent"("endsAt");
CREATE INDEX IF NOT EXISTS "AdminCalendarEvent_type_idx" ON "AdminCalendarEvent"("type");
CREATE INDEX IF NOT EXISTS "AdminCalendarEvent_createdById_idx" ON "AdminCalendarEvent"("createdById");
CREATE INDEX IF NOT EXISTS "AdminCalendarEvent_startsAt_endsAt_idx" ON "AdminCalendarEvent"("startsAt", "endsAt");
CREATE INDEX IF NOT EXISTS "AdminCalendarEventAssignee_userId_idx" ON "AdminCalendarEventAssignee"("userId");

DO $$ BEGIN
  ALTER TABLE "AdminCalendarEvent" ADD CONSTRAINT "AdminCalendarEvent_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AdminCalendarEventAssignee" ADD CONSTRAINT "AdminCalendarEventAssignee_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "AdminCalendarEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AdminCalendarEventAssignee" ADD CONSTRAINT "AdminCalendarEventAssignee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
