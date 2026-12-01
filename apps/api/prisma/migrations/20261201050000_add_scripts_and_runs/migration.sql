-- CreateEnum
CREATE TYPE "ScriptSource" AS ENUM ('generated', 'healed', 'manual');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "HealingConfidence" AS ENUM ('low', 'medium', 'high');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('queued', 'running', 'passed', 'failed', 'stopped', 'error');

-- CreateTable
CREATE TABLE "test_scripts" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "test_case_id" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "current_version_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_scripts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_script_versions" (
    "id" TEXT NOT NULL,
    "script_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "source" "ScriptSource" NOT NULL,
    "change_note" TEXT,
    "notes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "exploration" JSONB NOT NULL DEFAULT '[]',
    "skill_version_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_script_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "healing_proposals" (
    "id" TEXT NOT NULL,
    "script_id" TEXT NOT NULL,
    "run_id" TEXT,
    "base_version_id" TEXT NOT NULL,
    "proposed_code" TEXT NOT NULL,
    "root_cause" TEXT NOT NULL,
    "fix_summary" TEXT NOT NULL,
    "confidence" "HealingConfidence" NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "healing_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_runs" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "environment_id" TEXT NOT NULL,
    "script_id" TEXT NOT NULL,
    "script_version_id" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'queued',
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "duration_ms" INTEGER,
    "error_message" TEXT,
    "failure" JSONB,
    "logs" TEXT NOT NULL DEFAULT '',
    "artifacts" JSONB NOT NULL DEFAULT '[]',
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "test_scripts_test_case_id_key" ON "test_scripts"("test_case_id");

-- CreateIndex
CREATE UNIQUE INDEX "test_scripts_current_version_id_key" ON "test_scripts"("current_version_id");

-- CreateIndex
CREATE INDEX "test_scripts_project_id_updated_at_idx" ON "test_scripts"("project_id", "updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "test_script_versions_script_id_version_key" ON "test_script_versions"("script_id", "version");

-- CreateIndex
CREATE INDEX "healing_proposals_script_id_status_idx" ON "healing_proposals"("script_id", "status");

-- CreateIndex
CREATE INDEX "test_runs_project_id_created_at_idx" ON "test_runs"("project_id", "created_at");

-- CreateIndex
CREATE INDEX "test_runs_script_id_created_at_idx" ON "test_runs"("script_id", "created_at");

-- CreateIndex
CREATE INDEX "test_runs_status_idx" ON "test_runs"("status");

-- AddForeignKey
ALTER TABLE "test_scripts" ADD CONSTRAINT "test_scripts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_scripts" ADD CONSTRAINT "test_scripts_test_case_id_fkey" FOREIGN KEY ("test_case_id") REFERENCES "test_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_scripts" ADD CONSTRAINT "test_scripts_current_version_id_fkey" FOREIGN KEY ("current_version_id") REFERENCES "test_script_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_script_versions" ADD CONSTRAINT "test_script_versions_script_id_fkey" FOREIGN KEY ("script_id") REFERENCES "test_scripts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "healing_proposals" ADD CONSTRAINT "healing_proposals_script_id_fkey" FOREIGN KEY ("script_id") REFERENCES "test_scripts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "healing_proposals" ADD CONSTRAINT "healing_proposals_base_version_id_fkey" FOREIGN KEY ("base_version_id") REFERENCES "test_script_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "healing_proposals" ADD CONSTRAINT "healing_proposals_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "test_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_runs" ADD CONSTRAINT "test_runs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_runs" ADD CONSTRAINT "test_runs_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_runs" ADD CONSTRAINT "test_runs_script_id_fkey" FOREIGN KEY ("script_id") REFERENCES "test_scripts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_runs" ADD CONSTRAINT "test_runs_script_version_id_fkey" FOREIGN KEY ("script_version_id") REFERENCES "test_script_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

