-- CreateEnum
CREATE TYPE "SkillScope" AS ENUM ('shared', 'project');

-- CreateEnum
CREATE TYPE "SkillVersionStatus" AS ENUM ('approved', 'pending_review', 'rejected');

-- CreateEnum
CREATE TYPE "SkillExecutionStatus" AS ENUM ('loaded', 'succeeded', 'failed');

-- CreateEnum
CREATE TYPE "SkillExecutionRole" AS ENUM ('primary', 'supporting');

-- AlterEnum
ALTER TYPE "SkillKind" ADD VALUE 'knowledge';

-- AlterTable
ALTER TABLE "skill_versions" ADD COLUMN     "created_by_id" TEXT,
ADD COLUMN     "review_note" TEXT,
ADD COLUMN     "reviewed_at" TIMESTAMP(3),
ADD COLUMN     "reviewed_by_id" TEXT,
ADD COLUMN     "status" "SkillVersionStatus" NOT NULL DEFAULT 'approved';

-- AlterTable
ALTER TABLE "skills" ADD COLUMN     "is_protected" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "project_id" TEXT,
ADD COLUMN     "scope" "SkillScope" NOT NULL DEFAULT 'shared';

-- CreateTable
CREATE TABLE "skill_executions" (
    "id" TEXT NOT NULL,
    "skill_id" TEXT NOT NULL,
    "version_id" TEXT,
    "stage" TEXT NOT NULL,
    "role" "SkillExecutionRole" NOT NULL,
    "status" "SkillExecutionStatus" NOT NULL DEFAULT 'loaded',
    "score" DOUBLE PRECISION,
    "reasons" JSONB NOT NULL DEFAULT '[]',
    "ai_job_id" TEXT,
    "project_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skill_executions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "skill_executions_skill_id_created_at_idx" ON "skill_executions"("skill_id", "created_at");

-- CreateIndex
CREATE INDEX "skill_executions_ai_job_id_idx" ON "skill_executions"("ai_job_id");

-- CreateIndex
CREATE INDEX "skills_project_id_idx" ON "skills"("project_id");

-- AddForeignKey
ALTER TABLE "skills" ADD CONSTRAINT "skills_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_versions" ADD CONSTRAINT "skill_versions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_versions" ADD CONSTRAINT "skill_versions_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_executions" ADD CONSTRAINT "skill_executions_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_executions" ADD CONSTRAINT "skill_executions_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "skill_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_executions" ADD CONSTRAINT "skill_executions_ai_job_id_fkey" FOREIGN KEY ("ai_job_id") REFERENCES "ai_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_executions" ADD CONSTRAINT "skill_executions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Every skill that exists before this migration ships with the platform: protect it.
UPDATE "skills" SET "is_protected" = true;
