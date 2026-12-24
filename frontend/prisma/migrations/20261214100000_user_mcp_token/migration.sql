-- CreateTable
CREATE TABLE "UserMcpToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "tokenHash" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "UserMcpToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserMcpToken_tokenHash_key" ON "UserMcpToken"("tokenHash");

-- CreateIndex
CREATE INDEX "UserMcpToken_userId_idx" ON "UserMcpToken"("userId");

-- CreateIndex
CREATE INDEX "UserMcpToken_userId_revokedAt_idx" ON "UserMcpToken"("userId", "revokedAt");

-- AddForeignKey
ALTER TABLE "UserMcpToken" ADD CONSTRAINT "UserMcpToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
