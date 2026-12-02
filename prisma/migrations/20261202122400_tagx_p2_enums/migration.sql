-- New enum values must be committed before later migrations can use them.
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'REQUESTED';
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'QUOTED';
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'DECLINED';
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';
ALTER TYPE "CreatorStatus" ADD VALUE IF NOT EXISTS 'CHANGES_REQUESTED';
