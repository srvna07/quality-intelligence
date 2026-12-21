-- Organisations, roles and permissions, invitations and email settings.

-- Existing data moves into one "Default organisation". Legacy user roles map to roles:

--   first admin -> Organisation Owner, other admins -> Organisation Administrator,

--   qa_lead -> custom org role "Lead", tester -> Organisation Member.

--   Project memberships: admin -> Project Administrator, qa_lead -> QA Lead, tester -> QA Engineer.

-- System role permissions are written by the API at start-up from the permission catalogue.

-- CreateEnum
CREATE TYPE "OrganizationMemberStatus" AS ENUM ('active', 'suspended');

-- CreateEnum
CREATE TYPE "RoleScope" AS ENUM ('organization', 'project');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('active', 'on_hold', 'archived');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('pending', 'accepted', 'expired', 'revoked');

-- CreateEnum
CREATE TYPE "EmailDeliveryStatus" AS ENUM ('sent', 'failed');

-- CreateEnum
CREATE TYPE "SmtpSecurity" AS ENUM ('starttls', 'ssl', 'none');

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logo_url" TEXT,
    "description" TEXT,
    "website" TEXT,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_members" (
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "status" "OrganizationMemberStatus" NOT NULL DEFAULT 'active',
    "employee_id" TEXT,
    "department" TEXT,
    "designation" TEXT,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("organization_id","user_id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "scope" "RoleScope" NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" TEXT NOT NULL,
    "permission" TEXT NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission")
);

-- CreateTable
CREATE TABLE "invitations" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "first_name" TEXT,
    "last_name" TEXT,
    "employee_id" TEXT,
    "department" TEXT,
    "designation" TEXT,
    "org_role_id" TEXT NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'pending',
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "invited_by_id" TEXT,
    "accepted_by_id" TEXT,
    "accepted_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "last_sent_at" TIMESTAMP(3),
    "send_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitation_projects" (
    "invitation_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,

    CONSTRAINT "invitation_projects_pkey" PRIMARY KEY ("invitation_id","project_id")
);

-- CreateTable
CREATE TABLE "email_settings" (
    "organization_id" TEXT NOT NULL,
    "host" TEXT NOT NULL,
    "port" INTEGER NOT NULL,
    "security" "SmtpSecurity" NOT NULL,
    "username" TEXT NOT NULL,
    "password_encrypted" TEXT NOT NULL,
    "from_email" TEXT NOT NULL,
    "from_name" TEXT NOT NULL,
    "last_test_at" TIMESTAMP(3),
    "last_test_status" "EmailDeliveryStatus",
    "last_test_error" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_settings_pkey" PRIMARY KEY ("organization_id")
);

-- CreateTable
CREATE TABLE "email_deliveries" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "invitation_id" TEXT,
    "kind" TEXT NOT NULL,
    "to_email" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" "EmailDeliveryStatus" NOT NULL,
    "error" TEXT,
    "message_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_deliveries_pkey" PRIMARY KEY ("id")
);

-- AlterTable (nullable first, filled below)
ALTER TABLE "audit_logs" ADD COLUMN "details" JSONB,
ADD COLUMN "organization_id" TEXT;

ALTER TABLE "project_members" ADD COLUMN "role_id" TEXT,
ADD COLUMN "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "projects" ADD COLUMN "key" TEXT,
ADD COLUMN "organization_id" TEXT,
ADD COLUMN "owner_id" TEXT,
ADD COLUMN "status" "ProjectStatus" NOT NULL DEFAULT 'active';

ALTER TABLE "skills" ADD COLUMN "organization_id" TEXT;

ALTER TABLE "users" ADD COLUMN "is_platform_admin" BOOLEAN NOT NULL DEFAULT false;

-- Data
DO $$
DECLARE
  org TEXT := gen_random_uuid()::text;
  r_owner TEXT := gen_random_uuid()::text;
  r_admin TEXT := gen_random_uuid()::text;
  r_member TEXT := gen_random_uuid()::text;
  r_lead TEXT := gen_random_uuid()::text;
  p_admin TEXT := gen_random_uuid()::text;
  p_manager TEXT := gen_random_uuid()::text;
  p_lead TEXT := gen_random_uuid()::text;
  p_engineer TEXT := gen_random_uuid()::text;
  p_developer TEXT := gen_random_uuid()::text;
  p_viewer TEXT := gen_random_uuid()::text;
  owner_user TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "users") AND NOT EXISTS (SELECT 1 FROM "projects") THEN
    RETURN;
  END IF;

  INSERT INTO "organizations" ("id", "name", "slug", "settings", "updated_at")
  VALUES (org, 'Default organisation', 'default', '{}', CURRENT_TIMESTAMP);

  INSERT INTO "roles" ("id", "organization_id", "scope", "key", "name", "description", "is_system", "updated_at") VALUES
    (r_owner, org, 'organization', 'org-owner', 'Organisation Owner', 'Full control of the organisation, its owners and every project.', true, CURRENT_TIMESTAMP),
    (r_admin, org, 'organization', 'org-admin', 'Organisation Administrator', 'Manages employees, roles, projects and settings. Cannot change owners.', true, CURRENT_TIMESTAMP),
    (r_member, org, 'organization', 'org-member', 'Organisation Member', 'Belongs to the organisation. Project access comes from project roles.', true, CURRENT_TIMESTAMP),
    (p_admin, org, 'project', 'project-admin', 'Project Administrator', 'Every permission in the project, including deleting it.', true, CURRENT_TIMESTAMP),
    (p_manager, org, 'project', 'project-manager', 'Project Manager', 'Runs the project: members, settings, approvals and reports.', true, CURRENT_TIMESTAMP),
    (p_lead, org, 'project', 'qa-lead', 'QA Lead', 'Owns test design and automation, approves work and manages integrations.', true, CURRENT_TIMESTAMP),
    (p_engineer, org, 'project', 'qa-engineer', 'QA Engineer', 'Designs, automates and runs tests and logs defects.', true, CURRENT_TIMESTAMP),
    (p_developer, org, 'project', 'developer', 'Developer', 'Reads test work, runs tests and updates defects.', true, CURRENT_TIMESTAMP),
    (p_viewer, org, 'project', 'viewer', 'Viewer', 'Read-only access to the project.', true, CURRENT_TIMESTAMP);

  -- The legacy QA lead could create projects and manage skills across the deployment.
  IF EXISTS (SELECT 1 FROM "users" WHERE "role" = 'qa_lead') THEN
    INSERT INTO "roles" ("id", "organization_id", "scope", "key", "name", "description", "is_system", "updated_at")
    VALUES (r_lead, org, 'organization', 'lead', 'Lead', 'Migrated from the former QA lead role: creates projects and edits skills.', false, CURRENT_TIMESTAMP);
    INSERT INTO "role_permissions" ("role_id", "permission") VALUES
      (r_lead, 'projects:create'), (r_lead, 'employees:view'), (r_lead, 'skills:view'),
      (r_lead, 'skills:create'), (r_lead, 'skills:edit');
  END IF;

  SELECT "id" INTO owner_user FROM "users" WHERE "role" = 'admin' ORDER BY "created_at", "id" LIMIT 1;
  IF owner_user IS NULL THEN
    SELECT "id" INTO owner_user FROM "users" ORDER BY "created_at", "id" LIMIT 1;
  END IF;

  INSERT INTO "organization_members" ("organization_id", "user_id", "role_id", "status", "updated_at")
  SELECT org, u."id",
    CASE
      WHEN u."id" = owner_user THEN r_owner
      WHEN u."role" = 'admin' THEN r_admin
      WHEN u."role" = 'qa_lead' THEN r_lead
      ELSE r_member
    END,
    'active', CURRENT_TIMESTAMP
  FROM "users" u;

  UPDATE "users" SET "is_platform_admin" = true WHERE "role" = 'admin' OR "id" = owner_user;

  UPDATE "project_members" pm SET "role_id" = CASE u."role"
      WHEN 'admin' THEN p_admin
      WHEN 'qa_lead' THEN p_lead
      ELSE p_engineer
    END
  FROM "users" u WHERE u."id" = pm."user_id";

  UPDATE "projects" SET "organization_id" = org;
  UPDATE "skills" SET "organization_id" = org WHERE "is_protected" = false;
  UPDATE "audit_logs" SET "organization_id" = org;
END $$;

ALTER TABLE "projects" ALTER COLUMN "organization_id" SET NOT NULL;
ALTER TABLE "project_members" ALTER COLUMN "role_id" SET NOT NULL;

ALTER TABLE "users" DROP COLUMN "role";
DROP TYPE "UserRole";

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_user_id_key" ON "organization_members"("user_id");

-- CreateIndex
CREATE INDEX "organization_members_organization_id_status_idx" ON "organization_members"("organization_id", "status");

-- CreateIndex
CREATE INDEX "organization_members_role_id_idx" ON "organization_members"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_organization_id_employee_id_key" ON "organization_members"("organization_id", "employee_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_organization_id_scope_key_key" ON "roles"("organization_id", "scope", "key");

-- CreateIndex
CREATE UNIQUE INDEX "roles_organization_id_scope_name_key" ON "roles"("organization_id", "scope", "name");

-- CreateIndex
CREATE UNIQUE INDEX "invitations_token_hash_key" ON "invitations"("token_hash");

-- CreateIndex
CREATE INDEX "invitations_organization_id_status_idx" ON "invitations"("organization_id", "status");

-- CreateIndex
CREATE INDEX "invitations_email_idx" ON "invitations"("email");

-- CreateIndex
CREATE INDEX "invitation_projects_project_id_idx" ON "invitation_projects"("project_id");

-- CreateIndex
CREATE INDEX "email_deliveries_organization_id_created_at_idx" ON "email_deliveries"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "email_deliveries_invitation_id_idx" ON "email_deliveries"("invitation_id");

-- CreateIndex
CREATE INDEX "audit_logs_organization_id_created_at_idx" ON "audit_logs"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_id_idx" ON "audit_logs"("entity_id");

-- CreateIndex
CREATE INDEX "project_members_role_id_idx" ON "project_members"("role_id");

-- CreateIndex
CREATE INDEX "projects_organization_id_name_idx" ON "projects"("organization_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "projects_organization_id_key_key" ON "projects"("organization_id", "key");

-- CreateIndex
CREATE INDEX "skills_organization_id_idx" ON "skills"("organization_id");

-- One pending invitation per email address in an organisation.
CREATE UNIQUE INDEX "invitations_pending_email_key" ON "invitations"("organization_id", lower("email")) WHERE "status" = 'pending';

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skills" ADD CONSTRAINT "skills_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_org_role_id_fkey" FOREIGN KEY ("org_role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_accepted_by_id_fkey" FOREIGN KEY ("accepted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_projects" ADD CONSTRAINT "invitation_projects_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_projects" ADD CONSTRAINT "invitation_projects_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_projects" ADD CONSTRAINT "invitation_projects_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_settings" ADD CONSTRAINT "email_settings_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_deliveries" ADD CONSTRAINT "email_deliveries_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_deliveries" ADD CONSTRAINT "email_deliveries_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
