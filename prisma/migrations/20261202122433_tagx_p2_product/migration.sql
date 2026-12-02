-- TAGX Part 2: discovery, quotations, reports, verification, evaluation.
-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'ACTIONED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "ReportTarget" AS ENUM ('CREATOR', 'PORTFOLIO', 'REVIEW');


-- DropForeignKey
ALTER TABLE "Message" DROP CONSTRAINT "Message_bookingId_fkey";

-- AlterTable
ALTER TABLE "Booking" RENAME COLUMN "phone" TO "contactPhone";
ALTER TABLE "Booking" ADD COLUMN     "city" TEXT,
ADD COLUMN     "declineReason" TEXT,
ADD COLUMN     "enquiryId" TEXT,
ADD COLUMN     "eventType" TEXT,
ADD COLUMN     "matchEventId" TEXT,
ADD COLUMN     "quoteAmountInPaise" INTEGER,
ADD COLUMN     "quoteItems" JSONB,
ADD COLUMN     "quoteMessage" TEXT,
ADD COLUMN     "quoteValidUntil" TIMESTAMP(3),
ADD COLUMN     "quotedAt" TIMESTAMP(3),
ADD COLUMN     "requestExpiresAt" TIMESTAMP(3),
ALTER COLUMN "status" SET DEFAULT 'REQUESTED';

-- AlterTable
ALTER TABLE "City" ADD COLUMN     "rank" INTEGER NOT NULL DEFAULT 100;

-- AlterTable
ALTER TABLE "CreatorProfile" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "changesRequested" TEXT,
ADD COLUMN     "eventTypes" TEXT[],
ADD COLUMN     "idVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "isHidden" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "priceMaxInPaise" INTEGER,
ADD COLUMN     "priceMinInPaise" INTEGER,
ADD COLUMN     "radiusKm" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "styles" TEXT[],
ADD COLUMN     "verifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "enquiryId" TEXT,
ALTER COLUMN "bookingId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "PortfolioItem" ADD COLUMN     "isHidden" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "SavedCreator" ADD COLUMN     "searchLabel" TEXT,
ADD COLUMN     "searchQuery" TEXT;

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "clientId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,

    CONSTRAINT "Enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdDocument" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "creatorId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "blobPath" TEXT,
    "data" BYTEA,

    CONSTRAINT "IdDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "reporterId" TEXT NOT NULL,
    "targetType" "ReportTarget" NOT NULL,
    "targetId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "action" TEXT,
    "note" TEXT,
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchEvent" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "consented" BOOLEAN NOT NULL DEFAULT false,
    "criteria" JSONB,
    "rankedIds" TEXT[],
    "resultCount" INTEGER NOT NULL,
    "latencyMs" INTEGER NOT NULL,

    CONSTRAINT "MatchEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchOutcome" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "matchEventId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "creatorId" TEXT,
    "position" INTEGER,

    CONSTRAINT "MatchOutcome_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_clientId_creatorId_key" ON "Enquiry"("clientId", "creatorId");

-- CreateIndex
CREATE UNIQUE INDEX "IdDocument_creatorId_key" ON "IdDocument"("creatorId");

-- CreateIndex
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");

-- CreateIndex
CREATE INDEX "MatchEvent_createdAt_idx" ON "MatchEvent"("createdAt");

-- CreateIndex
CREATE INDEX "MatchOutcome_matchEventId_type_idx" ON "MatchOutcome"("matchEventId", "type");

-- CreateIndex
CREATE INDEX "Message_enquiryId_createdAt_idx" ON "Message"("enquiryId", "createdAt");

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "Enquiry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "Enquiry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "ClientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "CreatorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdDocument" ADD CONSTRAINT "IdDocument_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "CreatorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchEvent" ADD CONSTRAINT "MatchEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchOutcome" ADD CONSTRAINT "MatchOutcome_matchEventId_fkey" FOREIGN KEY ("matchEventId") REFERENCES "MatchEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------- Data ----------
-- Booking codes follow the TAGX prefix.
UPDATE "Booking" SET "code" = 'TX-' || substring("code" from 4) WHERE "code" LIKE 'FS-%';

-- List columns are never NULL.
UPDATE "CreatorProfile" SET "eventTypes" = '{}' WHERE "eventTypes" IS NULL;
UPDATE "CreatorProfile" SET "styles" = '{}' WHERE "styles" IS NULL;
ALTER TABLE "CreatorProfile" ALTER COLUMN "eventTypes" SET DEFAULT '{}', ALTER COLUMN "styles" SET DEFAULT '{}';

-- Karnataka first; a few other Indian cities rank after.
UPDATE "City" SET "rank" = 0 WHERE "state" = 'Karnataka';
INSERT INTO "City" ("name","state","latitude","longitude","rank") VALUES
('Mumbai','Maharashtra',19.0760,72.8777,10),
('Pune','Maharashtra',18.5204,73.8567,10),
('Hyderabad','Telangana',17.3850,78.4867,10),
('Chennai','Tamil Nadu',13.0827,80.2707,10),
('Kochi','Kerala',9.9312,76.2673,10),
('Panaji','Goa',15.4909,73.8278,10),
('Delhi','Delhi',28.6139,77.2090,10)
ON CONFLICT ("name") DO NOTHING;
UPDATE "CreatorProfile" SET "city" = 'Hubballi' WHERE "city" = 'Hubballi-Dharwad';
UPDATE "ClientProfile" SET "city" = 'Hubballi' WHERE "city" = 'Hubballi-Dharwad';
UPDATE "CreatorProfile" SET "approvedAt" = "updatedAt" WHERE "status" = 'APPROVED';

-- Default match weights (sum to 1).
INSERT INTO "PlatformSetting" ("key","value","updatedAt") VALUES
('matchWeights','{"S":0.3,"B":0.2,"L":0.2,"A":0.15,"R":0.1,"V":0.05}',CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
