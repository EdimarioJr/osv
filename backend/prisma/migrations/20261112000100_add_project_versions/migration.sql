-- CreateTable
CREATE TABLE "ProjectVersions" (
    "UniqueID" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "structure" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectVersions_pkey" PRIMARY KEY ("UniqueID")
);

-- CreateIndex
CREATE INDEX "ProjectVersions_project_id_createdAt_idx" ON "ProjectVersions"("project_id", "createdAt");

-- AddForeignKey
ALTER TABLE "ProjectVersions" ADD CONSTRAINT "ProjectVersions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "Project"("UniqueID") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectVersions" ADD CONSTRAINT "ProjectVersions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("UniqueID") ON DELETE RESTRICT ON UPDATE CASCADE;
