-- Content calendar day notes (strategy planning)
CREATE TABLE "ContentDayNote" (
    "id" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "body" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentDayNote_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ContentDayNote_day_idx" ON "ContentDayNote"("day");
CREATE INDEX "ContentDayNote_createdById_idx" ON "ContentDayNote"("createdById");

ALTER TABLE "ContentDayNote" ADD CONSTRAINT "ContentDayNote_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
