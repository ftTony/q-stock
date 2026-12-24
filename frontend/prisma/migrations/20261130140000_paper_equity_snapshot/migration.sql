-- Daily paper equity snapshots (cash book calendar).
CREATE TABLE IF NOT EXISTS "PaperEquitySnapshot" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "accountType" "AccountType" NOT NULL DEFAULT 'cash',
  "asOfDate" DATE NOT NULL,
  "equity" DECIMAL(18,4) NOT NULL,
  "cashUsd" DECIMAL(18,4) NOT NULL,
  "positionsValueUsd" DECIMAL(18,4) NOT NULL,
  "borrowedUsd" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "source" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaperEquitySnapshot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PaperEquitySnapshot_userId_accountType_asOfDate_key"
  ON "PaperEquitySnapshot"("userId", "accountType", "asOfDate");
CREATE INDEX IF NOT EXISTS "PaperEquitySnapshot_userId_accountType_asOfDate_idx"
  ON "PaperEquitySnapshot"("userId", "accountType", "asOfDate");

ALTER TABLE "PaperEquitySnapshot"
  DROP CONSTRAINT IF EXISTS "PaperEquitySnapshot_userId_fkey";
ALTER TABLE "PaperEquitySnapshot"
  ADD CONSTRAINT "PaperEquitySnapshot_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
