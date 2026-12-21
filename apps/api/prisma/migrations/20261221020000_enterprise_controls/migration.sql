-- AlterTable
ALTER TABLE "ai_jobs" ADD COLUMN     "cost_usd" DOUBLE PRECISION,
ADD COLUMN     "llm_retries" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "ai_monthly_token_limit" INTEGER;

-- CreateTable
CREATE TABLE "project_members" (
    "project_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "added_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_members_pkey" PRIMARY KEY ("project_id","user_id")
);

-- CreateIndex
CREATE INDEX "project_members_user_id_idx" ON "project_members"("user_id");

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Data: keep today's access for existing data. Every existing non-admin user becomes a member
-- of every existing project, so nobody loses access on upgrade. New users and new projects
-- start with explicit membership only.
INSERT INTO "project_members" ("project_id", "user_id", "created_at")
SELECT p."id", u."id", CURRENT_TIMESTAMP
FROM "projects" p
CROSS JOIN "users" u
WHERE u."deleted_at" IS NULL AND u."role" <> 'admin'
ON CONFLICT DO NOTHING;
