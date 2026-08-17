-- CreateEnum
CREATE TYPE "TutorInteractionMode" AS ENUM ('ASK', 'REVIEW');

-- CreateTable
CREATE TABLE "TutorInteractions" (
    "UniqueID" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "mode" "TutorInteractionMode" NOT NULL,
    "question" TEXT,
    "response" JSONB NOT NULL,
    "structureSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TutorInteractions_pkey" PRIMARY KEY ("UniqueID")
);

-- AddForeignKey
ALTER TABLE "TutorInteractions" ADD CONSTRAINT "TutorInteractions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "Project"("UniqueID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TutorInteractions" ADD CONSTRAINT "TutorInteractions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("UniqueID") ON DELETE RESTRICT ON UPDATE CASCADE;
