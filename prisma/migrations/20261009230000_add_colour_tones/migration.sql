-- CreateTable
CREATE TABLE IF NOT EXISTS "ColourTone" (
    "id" TEXT NOT NULL,
    "showcasingSection" TEXT NOT NULL,
    "labelPt" TEXT NOT NULL,
    "labelEn" TEXT NOT NULL,
    "swatch" TEXT NOT NULL,
    "sparkle" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ColourTone_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ColourTone_showcasingSection_key" ON "ColourTone"("showcasingSection");
CREATE INDEX IF NOT EXISTS "ColourTone_isActive_sortOrder_idx" ON "ColourTone"("isActive", "sortOrder");

-- Seed existing tone groups (same showcasing values products already use)
INSERT INTO "ColourTone" ("id", "showcasingSection", "labelPt", "labelEn", "swatch", "sparkle", "sortOrder", "isActive", "createdAt", "updatedAt")
VALUES
  ('reds', 'reds', 'Vermelhos e Castanhos', 'Reds and Browns', '#8B1E1E', false, 10, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('oranges', 'oranges', 'Laranjas e Amarelos', 'Oranges and Yellows', '#E87A2E', false, 20, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('brights', 'brights', 'Brights', 'Brights', '#FF3CAC', true, 30, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('fluorescents', 'fluorescents', 'Fluorescentes', 'Fluorescents', '#CCFF00', false, 40, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('blues-greens', 'blues-greens', 'Azuis e Verdes', 'Blues and Greens', '#2E6B8A', false, 50, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('pinks', 'pinks', 'Rosas e Roxos', 'Pinks and Purples', '#D4568A', false, 60, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nudes', 'nudes', 'Brancos e Nudes', 'Whites and Nudes', '#E8D5C4', false, 70, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
