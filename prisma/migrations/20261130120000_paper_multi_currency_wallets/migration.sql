-- Multi-currency paper wallets + teaching FX rates + conversion ledger.

ALTER TABLE "PaperAccount"
  ADD COLUMN IF NOT EXISTS "reportingCurrency" TEXT NOT NULL DEFAULT 'USD';

CREATE TABLE IF NOT EXISTS "PaperCashWallet" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "currency" TEXT NOT NULL,
  "balance" DECIMAL(18,4) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaperCashWallet_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PaperCashWallet_accountId_currency_key"
  ON "PaperCashWallet"("accountId", "currency");
CREATE INDEX IF NOT EXISTS "PaperCashWallet_accountId_idx"
  ON "PaperCashWallet"("accountId");

ALTER TABLE "PaperCashWallet"
  DROP CONSTRAINT IF EXISTS "PaperCashWallet_accountId_fkey";
ALTER TABLE "PaperCashWallet"
  ADD CONSTRAINT "PaperCashWallet_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "PaperAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "PaperFxRate" (
  "id" TEXT NOT NULL,
  "base" TEXT NOT NULL,
  "quote" TEXT NOT NULL,
  "rate" DECIMAL(18,8) NOT NULL,
  "asOfDate" DATE NOT NULL,
  "source" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaperFxRate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PaperFxRate_base_quote_asOfDate_key"
  ON "PaperFxRate"("base", "quote", "asOfDate");
CREATE INDEX IF NOT EXISTS "PaperFxRate_base_quote_asOfDate_idx"
  ON "PaperFxRate"("base", "quote", "asOfDate");

CREATE TABLE IF NOT EXISTS "PaperFxConversion" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "accountType" "AccountType" NOT NULL,
  "fromCurrency" TEXT NOT NULL,
  "toCurrency" TEXT NOT NULL,
  "fromAmount" DECIMAL(18,4) NOT NULL,
  "toAmount" DECIMAL(18,4) NOT NULL,
  "rate" DECIMAL(18,8) NOT NULL,
  "rateAsOf" DATE NOT NULL,
  "borrowedUsdDelta" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaperFxConversion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PaperFxConversion_accountId_createdAt_idx"
  ON "PaperFxConversion"("accountId", "createdAt");
CREATE INDEX IF NOT EXISTS "PaperFxConversion_userId_accountType_createdAt_idx"
  ON "PaperFxConversion"("userId", "accountType", "createdAt");

ALTER TABLE "PaperFxConversion"
  DROP CONSTRAINT IF EXISTS "PaperFxConversion_accountId_fkey";
ALTER TABLE "PaperFxConversion"
  ADD CONSTRAINT "PaperFxConversion_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "PaperAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migrate existing cashBalance into USD wallets; other currencies at 0.
INSERT INTO "PaperCashWallet" ("id", "accountId", "currency", "balance", "createdAt", "updatedAt")
SELECT
  concat('w_usd_', "id"),
  "id",
  'USD',
  "cashBalance",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "PaperAccount"
WHERE NOT EXISTS (
  SELECT 1 FROM "PaperCashWallet" w
  WHERE w."accountId" = "PaperAccount"."id" AND w."currency" = 'USD'
);

INSERT INTO "PaperCashWallet" ("id", "accountId", "currency", "balance", "createdAt", "updatedAt")
SELECT concat('w_hkd_', "id"), "id", 'HKD', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "PaperAccount"
WHERE NOT EXISTS (
  SELECT 1 FROM "PaperCashWallet" w
  WHERE w."accountId" = "PaperAccount"."id" AND w."currency" = 'HKD'
);

INSERT INTO "PaperCashWallet" ("id", "accountId", "currency", "balance", "createdAt", "updatedAt")
SELECT concat('w_cny_', "id"), "id", 'CNY', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "PaperAccount"
WHERE NOT EXISTS (
  SELECT 1 FROM "PaperCashWallet" w
  WHERE w."accountId" = "PaperAccount"."id" AND w."currency" = 'CNY'
);

INSERT INTO "PaperCashWallet" ("id", "accountId", "currency", "balance", "createdAt", "updatedAt")
SELECT concat('w_usdt_', "id"), "id", 'USDT', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "PaperAccount"
WHERE NOT EXISTS (
  SELECT 1 FROM "PaperCashWallet" w
  WHERE w."accountId" = "PaperAccount"."id" AND w."currency" = 'USDT'
);

-- Seed teaching FX rates for today (UTC).
INSERT INTO "PaperFxRate" ("id", "base", "quote", "rate", "asOfDate", "source", "createdAt")
SELECT 'fx_usd_hkd_seed', 'USD', 'HKD', 7.80000000, CURRENT_DATE, 'teaching-seed', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "PaperFxRate" WHERE "base" = 'USD' AND "quote" = 'HKD' AND "asOfDate" = CURRENT_DATE
);

INSERT INTO "PaperFxRate" ("id", "base", "quote", "rate", "asOfDate", "source", "createdAt")
SELECT 'fx_usd_cny_seed', 'USD', 'CNY', 7.20000000, CURRENT_DATE, 'teaching-seed', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "PaperFxRate" WHERE "base" = 'USD' AND "quote" = 'CNY' AND "asOfDate" = CURRENT_DATE
);

INSERT INTO "PaperFxRate" ("id", "base", "quote", "rate", "asOfDate", "source", "createdAt")
SELECT 'fx_usd_usdt_seed', 'USD', 'USDT', 1.00000000, CURRENT_DATE, 'teaching-seed', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "PaperFxRate" WHERE "base" = 'USD' AND "quote" = 'USDT' AND "asOfDate" = CURRENT_DATE
);
