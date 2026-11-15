-- CreateTable
CREATE TABLE "TutorFailures" (
    "UniqueID" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "mode" "TutorInteractionMode" NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TutorFailures_pkey" PRIMARY KEY ("UniqueID")
);

-- CreateIndex
CREATE INDEX "TutorFailures_project_id_createdAt_idx" ON "TutorFailures"("project_id", "createdAt");

-- AddForeignKey
ALTER TABLE "TutorFailures" ADD CONSTRAINT "TutorFailures_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "Project"("UniqueID") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TutorFailures" ADD CONSTRAINT "TutorFailures_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("UniqueID") ON DELETE RESTRICT ON UPDATE CASCADE;
