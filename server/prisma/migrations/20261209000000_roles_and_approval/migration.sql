-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'SMALL_BUSINESS_OWNER', 'ADMIN');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'USER';

-- AlterTable
ALTER TABLE "campaigns"
ADD COLUMN "approval_status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "rejection_reason" TEXT,
ADD COLUMN "reviewed_at" TIMESTAMPTZ(3),
ADD COLUMN "reviewed_by_id" TEXT;

-- CreateIndex
CREATE INDEX "campaigns_approval_status_idx" ON "campaigns"("approval_status");

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: campaigns that were live before this migration remain publicly visible.
UPDATE "campaigns" SET "approval_status" = 'APPROVED', "reviewed_at" = "updated_at";
