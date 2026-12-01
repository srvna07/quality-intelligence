-- CreateEnum
CREATE TYPE "RequirementPriority" AS ENUM ('low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "RequirementSource" AS ENUM ('manual', 'azure_devops');

-- CreateTable
CREATE TABLE "requirements" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "acceptance_criteria" TEXT NOT NULL DEFAULT '',
    "priority" "RequirementPriority" NOT NULL DEFAULT 'medium',
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source" "RequirementSource" NOT NULL DEFAULT 'manual',
    "external_id" TEXT,
    "external_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "azure_devops_connections" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "organization_url" TEXT NOT NULL,
    "azure_project" TEXT NOT NULL,
    "pat_encrypted" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "azure_devops_connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "requirements_project_id_updated_at_idx" ON "requirements"("project_id", "updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "requirements_project_id_source_external_id_key" ON "requirements"("project_id", "source", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "azure_devops_connections_project_id_key" ON "azure_devops_connections"("project_id");

-- AddForeignKey
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "azure_devops_connections" ADD CONSTRAINT "azure_devops_connections_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

