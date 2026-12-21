# Database and migrations

PostgreSQL with Prisma (`apps/api/prisma/schema.prisma`).

## Commands

```bash
pnpm db:up                                                # start PostgreSQL (and the gateway) in Docker
pnpm --filter @quality-intelligence/api db:migrate        # development: apply and create migrations
pnpm --filter @quality-intelligence/api exec prisma migrate deploy   # production: apply only
pnpm --filter @quality-intelligence/api db:seed           # admin user and skills; never overwrites edits
```

## Main tables

| Area | Tables |
|---|---|
| Organisations and access | `organizations`, `organization_members` (one organisation per user, org role, status, employee details), `roles` and `role_permissions` (system and custom, organisation or project scope), `project_members` (project role per member), `invitations` and `invitation_projects`, `email_settings` (encrypted SMTP password), `email_deliveries` |
| Accounts | `users` (with `is_platform_admin`, `failed_login_count`, `locked_until`, `last_login_at`), refresh sessions, `api_tokens` |
| Projects | projects (organisation, key unique per organisation, status, owner), environments (encrypted test passwords) |
| Requirements | `requirements` with `source`, `integration_id`, `external_id`, `work_item_type`, `external_state`, `external_updated_at`, `comments` and `relations` (JSON); unique per project, integration and external id |
| Integrations | `integrations` (provider, config JSON, encrypted token, status, account, sync summary) |
| Test design | analyses, scenarios, test cases, skills and skill versions |
| Automation | scripts and versions, runs, healing proposals |
| Quality | `coverage_reports`, `test_case_reviews`, `work_item_assessments`, `failure_analyses`, `insight_reports` |
| Defects | `defects` (severity, priority, status, origin, integration, external id and URL, raised at) |
| Operations | `ai_jobs` (status, result, error, model, calls, tokens, duration), audit log |

## Migrations added in this upgrade

| Migration | Changes |
|---|---|
| `20261221000000_quality_intelligence` | Login lockout fields, API tokens, durable AI jobs, coverage reports, test case reviews, failure analyses, defects, insight reports |
| `20261221010000_integrations` | Integrations, GitHub as a requirement source, work item fields on requirements, tracker fields on defects, work item assessments. **Data migration**: each row of the old `azure_devops_connections` table becomes an Azure DevOps integration with the same id and its encrypted PAT unchanged; Azure requirements are linked to it; then the old table is dropped |

| `20261221100000_skills_engine` | Knowledge skills (`SkillKind.knowledge`), skill scope (shared or project) and protection, version review status with author and reviewer, and `skill_executions` (which skill each AI step loaded, why, and the outcome). Marks every existing skill as protected. Run the seed afterwards to load the 69 knowledge skills and the updated workflow skill metadata |
| `20261221120000_organizations_rbac` | Organisations, roles and permissions, organisation members, invitations, email settings and delivery log; organisation, key, status and owner on projects; role on project members; organisation on skills and audit entries; `users.is_platform_admin`. **Data migration**: existing users, projects, skills and audit entries move into one "Default organisation" and old roles map to the new ones (see [rbac.md](rbac.md#upgrading-an-existing-database)); then `users.role` and its enum are dropped |
| `20261221020000_enterprise_controls` | `project_members` (project isolation), per-project AI token budget, AI job retries and estimated cost. **Data migration**: every existing non-admin user becomes a member of every existing project, so nobody loses access on upgrade |

Apart from the organisations migration, which rewrites roles in one transaction, these migrations only add columns with defaults or nullable columns. Back up before running them in production, as with any migration.
