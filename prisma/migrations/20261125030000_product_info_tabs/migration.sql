-- Optional PDP info tabs. Additive only: existing product data is untouched.
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "howToUse" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "ingredients" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "specifications" TEXT;
