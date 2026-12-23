-- Rule-candidate mining jobs (Python Worker)
CREATE TABLE IF NOT EXISTS "StrategyMiningJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "result" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StrategyMiningJob_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "StrategyMiningJob_userId_createdAt_idx" ON "StrategyMiningJob"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "StrategyMiningJob_status_idx" ON "StrategyMiningJob"("status");

ALTER TABLE "StrategyMiningJob" DROP CONSTRAINT IF EXISTS "StrategyMiningJob_userId_fkey";
ALTER TABLE "StrategyMiningJob" ADD CONSTRAINT "StrategyMiningJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
