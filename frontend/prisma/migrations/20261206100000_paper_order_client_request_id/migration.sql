-- Idempotent place-order: clientRequestId unique per user (NULLs allowed for legacy rows).
ALTER TABLE "PaperOrder" ADD COLUMN IF NOT EXISTS "clientRequestId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "PaperOrder_userId_clientRequestId_key"
ON "PaperOrder"("userId", "clientRequestId");
