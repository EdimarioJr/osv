-- AlterTable
ALTER TABLE "TutorInteractions" ADD COLUMN     "requestedHelpType" TEXT,
ADD COLUMN     "feedbackType" TEXT,
ADD COLUMN     "topic" TEXT,
ADD COLUMN     "structureSource" TEXT,
ADD COLUMN     "unsavedChanges" BOOLEAN,
ADD COLUMN     "projectVersionId" TEXT;
