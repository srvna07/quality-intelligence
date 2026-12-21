-- CreateEnum
CREATE TYPE "IntegrationProvider" AS ENUM ('github', 'azure_devops');

-- CreateEnum
CREATE TYPE "IntegrationStatus" AS ENUM ('connected', 'error', 'disconnected');

-- AlterEnum
ALTER TYPE "RequirementSource" ADD VALUE 'github';


-- DropIndex
DROP INDEX "requirements_project_id_source_external_id_key";

-- AlterTable
ALTER TABLE "defects" ADD COLUMN     "external_id" TEXT,
ADD COLUMN     "external_url" TEXT,
ADD COLUMN     "integration_id" TEXT,
ADD COLUMN     "priority" "RequirementPriority" NOT NULL DEFAULT 'medium',
ADD COLUMN     "raised_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "requirements" ADD COLUMN     "comments" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "external_state" TEXT,
ADD COLUMN     "external_updated_at" TIMESTAMP(3),
ADD COLUMN     "integration_id" TEXT,
ADD COLUMN     "relations" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "work_item_type" TEXT;


-- CreateTable
CREATE TABLE "integrations" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "provider" "IntegrationProvider" NOT NULL,
    "name" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "external_key" TEXT NOT NULL,
    "secret_encrypted" TEXT,
    "status" "IntegrationStatus" NOT NULL DEFAULT 'connected',
    "status_message" TEXT,
    "account_name" TEXT,
    "last_checked_at" TIMESTAMP(3),
    "last_synced_at" TIMESTAMP(3),
    "last_sync_summary" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_item_assessments" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "requirement_id" TEXT NOT NULL,
    "risk_level" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "skill_version_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_item_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "integrations_project_id_idx" ON "integrations"("project_id");

-- CreateIndex
CREATE UNIQUE INDEX "integrations_project_id_provider_external_key_key" ON "integrations"("project_id", "provider", "external_key");

-- CreateIndex
CREATE INDEX "work_item_assessments_requirement_id_created_at_idx" ON "work_item_assessments"("requirement_id", "created_at");

-- CreateIndex
CREATE INDEX "requirements_integration_id_idx" ON "requirements"("integration_id");

-- CreateIndex
CREATE UNIQUE INDEX "requirements_project_id_integration_id_external_id_key" ON "requirements"("project_id", "integration_id", "external_id");

-- AddForeignKey
ALTER TABLE "integrations" ADD CONSTRAINT "integrations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_integration_id_fkey" FOREIGN KEY ("integration_id") REFERENCES "integrations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "defects" ADD CONSTRAINT "defects_integration_id_fkey" FOREIGN KEY ("integration_id") REFERENCES "integrations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_item_assessments" ADD CONSTRAINT "work_item_assessments_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Move existing Azure DevOps connections into the shared integrations table, keeping the
-- encrypted PAT as is, and link the requirements imported through them.
INSERT INTO "integrations" ("id", "project_id", "provider", "name", "config", "external_key", "secret_encrypted", "status", "created_at", "updated_at")
SELECT
    "id",
    "project_id",
    'azure_devops',
    'Azure DevOps · ' || "azure_project",
    jsonb_build_object('organizationUrl', "organization_url", 'azureProject', "azure_project", 'workItemTypes', jsonb_build_array('User Story', 'Product Backlog Item')),
    "organization_url" || '|' || "azure_project",
    "pat_encrypted",
    'connected',
    "created_at",
    "updated_at"
FROM "azure_devops_connections";

UPDATE "requirements" r
SET "integration_id" = c."id", "work_item_type" = 'User Story'
FROM "azure_devops_connections" c
WHERE r."project_id" = c."project_id" AND r."source" = 'azure_devops';

-- DropTable
DROP TABLE "azure_devops_connections";
