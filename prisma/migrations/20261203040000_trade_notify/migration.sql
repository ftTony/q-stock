-- CreateEnum
CREATE TYPE "TradeNotifyKind" AS ENUM ('placed', 'filled', 'rejected');

-- CreateTable
CREATE TABLE "TradeNotify" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "kind" "TradeNotifyKind" NOT NULL,
    "symbol" TEXT NOT NULL,
    "assetType" "AssetType" NOT NULL,
    "side" "OrderSide" NOT NULL,
    "qty" DECIMAL(18,8) NOT NULL,
    "price" DECIMAL(18,8),
    "rejectReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "TradeNotify_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TradeNotify_userId_createdAt_idx" ON "TradeNotify"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "TradeNotify_userId_readAt_idx" ON "TradeNotify"("userId", "readAt");

-- AddForeignKey
ALTER TABLE "TradeNotify" ADD CONSTRAINT "TradeNotify_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
