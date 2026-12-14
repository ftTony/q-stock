-- CreateEnum
CREATE TYPE "FeedbackCategory" AS ENUM ('feature', 'usage', 'content', 'account', 'other');

-- AlterTable
ALTER TABLE "FeatureSuggestion" ADD COLUMN     "category" "FeedbackCategory" NOT NULL DEFAULT 'feature';
