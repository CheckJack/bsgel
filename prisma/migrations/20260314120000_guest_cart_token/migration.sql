-- Additive guest carts: optional userId + guestToken (logged-in carts unchanged).
ALTER TABLE "Cart" ALTER COLUMN "userId" DROP NOT NULL;

ALTER TABLE "Cart" ADD COLUMN IF NOT EXISTS "guestToken" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Cart_guestToken_key" ON "Cart"("guestToken");
