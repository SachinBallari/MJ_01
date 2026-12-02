-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('PENDING', 'DONE', 'FAILED');

-- CreateTable
CREATE TABLE "SheetSyncJob" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "status" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "syncedAt" TIMESTAMP(3),

    CONSTRAINT "SheetSyncJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SheetSyncJob_status_nextAttemptAt_idx" ON "SheetSyncJob"("status", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "SheetSyncJob_entity_entityId_key" ON "SheetSyncJob"("entity", "entityId");

