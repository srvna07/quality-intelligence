-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('draft', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "ContentOrigin" AS ENUM ('ai', 'manual');

-- CreateEnum
CREATE TYPE "ScenarioType" AS ENUM ('positive', 'negative', 'edge', 'security', 'accessibility', 'usability');

-- CreateTable
CREATE TABLE "requirement_analyses" (
    "id" TEXT NOT NULL,
    "requirement_id" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "skill_version_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "requirement_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_scenarios" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "requirement_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" "ScenarioType" NOT NULL,
    "priority" "RequirementPriority" NOT NULL,
    "preconditions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "covered_criteria" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ReviewStatus" NOT NULL DEFAULT 'draft',
    "origin" "ContentOrigin" NOT NULL DEFAULT 'ai',
    "skill_version_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_scenarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_cases" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "scenario_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "preconditions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "steps" JSONB NOT NULL,
    "test_data" JSONB NOT NULL,
    "priority" "RequirementPriority" NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ReviewStatus" NOT NULL DEFAULT 'draft',
    "origin" "ContentOrigin" NOT NULL DEFAULT 'ai',
    "skill_version_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_cases_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "requirement_analyses_requirement_id_created_at_idx" ON "requirement_analyses"("requirement_id", "created_at");

-- CreateIndex
CREATE INDEX "test_scenarios_project_id_requirement_id_idx" ON "test_scenarios"("project_id", "requirement_id");

-- CreateIndex
CREATE INDEX "test_scenarios_project_id_status_idx" ON "test_scenarios"("project_id", "status");

-- CreateIndex
CREATE INDEX "test_cases_project_id_scenario_id_idx" ON "test_cases"("project_id", "scenario_id");

-- CreateIndex
CREATE INDEX "test_cases_project_id_status_idx" ON "test_cases"("project_id", "status");

-- AddForeignKey
ALTER TABLE "requirement_analyses" ADD CONSTRAINT "requirement_analyses_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_scenarios" ADD CONSTRAINT "test_scenarios_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_scenarios" ADD CONSTRAINT "test_scenarios_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_cases" ADD CONSTRAINT "test_cases_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_cases" ADD CONSTRAINT "test_cases_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "test_scenarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

