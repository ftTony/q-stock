-- CreateTable
CREATE TABLE "UserChartIndicator" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortLabel" TEXT NOT NULL,
    "lang" TEXT NOT NULL DEFAULT 'ts',
    "pane" TEXT NOT NULL DEFAULT 'separate',
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserChartIndicator_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserChartIndicator_userId_idx" ON "UserChartIndicator"("userId");

-- AddForeignKey
ALTER TABLE "UserChartIndicator" ADD CONSTRAINT "UserChartIndicator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
