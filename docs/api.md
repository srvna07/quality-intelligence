# API

Base path: `/api/v1`. Swagger UI at `/api/docs` when `SWAGGER_ENABLED=true`.

## Auth and context

- `POST /auth/login` returns an access token and sets an HttpOnly refresh cookie. Send `Authorization: Bearer <token>`.
- `POST /auth/refresh`, `POST /auth/logout`.
- Project-scoped routes need `x-project-id` (and `x-environment-id` where an environment matters). Every route needs named permissions (see [rbac.md](rbac.md)). A project outside the caller's organisation answers 404; a missing permission answers 403 and is recorded in the audit log.
- Errors use `{ statusCode, message, error }`. Validation errors list each field.

## AI jobs

Slow AI calls return `202 { jobId }`. When the project's monthly token budget is used up, they return 429 instead. Poll `GET /ai-jobs/:jobId` until `status` is `succeeded` (with `result`) or `failed` (with `error`). `GET /ai-jobs?page=&kind=&status=` lists jobs with usage totals. `GET /ai/status` reports gateway reachability and models.

## Endpoints added by the platform upgrade

| Method and path | Permission | Purpose |
|---|---|---|
| `GET /quality/traceability` | member | Requirement to test to run matrix with totals |
| `GET, POST /quality/requirements/:id/coverage` | member | Latest coverage report; run analysis (job) |
| `POST /quality/requirements/:id/coverage/apply-gap` | member | Turn a gap into a draft scenario |
| `GET, POST /quality/test-cases/:id/review` | member | Latest review; run review (job) |
| `GET /quality/insights`, `POST /quality/insights/summary` | member | Insights; AI briefing (job) |
| `GET, POST /test-runs/:runId/investigation` | member | Latest investigation; investigate (job, body `{ allowHealing }`) |
| `GET, POST /defects`, `GET, PATCH /defects/:id` | member | List (filters `status`, `severity`), create, read, edit |
| `POST /defects/:id/status` | review.approve | Move between draft, open, resolved, dismissed |
| `POST /defects/:id/duplicates` | member | AI duplicate check (body `{ integrationId? }`) |
| `POST /defects/:id/raise` | review.approve | Create the bug in the tracker |
| `POST /defects/:id/link` | review.approve | Link an existing issue or work item |
| `GET /integrations`, `GET /integrations/:id` | member | List and read (tokens are never returned) |
| `POST /integrations` | projects.manage | Connect (tests first) |
| `POST /integrations/test`, `POST /integrations/containers` | projects.manage | Test a draft; list repositories or projects for a token |
| `PATCH /integrations/:id` | projects.manage | Update settings or token |
| `POST /integrations/:id/test`, `/sync`, `/disconnect`, `/reconnect` | projects.manage | Connection lifecycle and sync |
| `DELETE /integrations/:id` | projects.manage | Remove |
| `GET, POST /requirements/:id/assessment` | member | Latest work item assessment; assess (job) |
| `GET /projects/:id/members` | projects:view | Project members with their roles |
| `GET /projects/:id/members/candidates?search=` | projects:manage-members | Organisation employees who can be added |
| `POST /projects/:id/members` | projects:manage-members | Add several members with one role (`{ userIds, roleId }`) |
| `PATCH, DELETE /projects/:id/members/:userId` | projects:manage-members | Change a member's role or remove them |
| `GET /projects/:id/roles`, `GET /projects/:id/access` | projects:view | Project roles; the caller's permissions in the project |
| `GET /ai-jobs/budget` | member | Monthly token budget and use |
| `PUT /ai-jobs/budget` | projects.manage | Set the project's budget (`null` uses the default) |
| `GET /quality/release-readiness` | member | Gates, verdict and risk-ranked regression list |
| `GET /quality/approvals` | member | Everything waiting for review |
| `POST /account/password` | any member | Change own password |
| `GET, POST /account/tokens`, `DELETE /account/tokens/:id` | any member | Personal access tokens for MCP |
| `POST /mcp` | personal access token | MCP server (see [mcp.md](mcp.md)) |

`GET /requirements` also accepts `source`, `integrationId` and `workItemType` filters.

The existing endpoints (projects, environments, requirements, test design, scripts, runs, audit, dashboard, Azure DevOps import) are unchanged.

### Skills

The Skills API adds a dashboard, tool registry, routing preview, library evaluation, custom and imported skills, review (approve or reject), usage and quality per skill, and export. Non-admin edits to shared skills now wait for an admin's review, and only admins can switch off a platform skill. The full list is in [skills-engine.md](skills-engine.md#api).

### Organisation, roles, employees and invitations

The permission names in the earlier tables come from before the permission catalogue; each route now checks the matching catalogue key (for example `review.approve` became `scenarios:approve`, `test-cases:approve`, `test-scripts:approve` or `defects:approve`, and `projects.manage` became `integrations:configure`, `projects:manage-members` or `projects:manage-settings`).

| Method and path | Permission | Purpose |
|---|---|---|
| `GET /organization` | any member | The caller's organisation |
| `PATCH /organization` | organisation:manage | Name, logo, description, settings and access policies |
| `GET /organization/summary` | employees:view | Counts of employees, invitations, roles and projects |
| `GET /organization/permissions` | roles:view | The permission catalogue grouped by module |
| `GET /organization/access?userId=&projectId=&permission=` | employees:view | Effective permissions and why one is granted or not |
| `GET, PUT /organization/email` | email-settings:manage | SMTP settings (the password is write-only) |
| `POST /organization/email/test` | email-settings:manage | Send a test email with saved or draft settings |
| `GET /organization/email/deliveries` | email-settings:manage | Delivery log |
| `GET /roles?scope=`, `GET /roles/:id` | roles:view | Roles with permissions and member counts |
| `POST /roles`, `PATCH /roles/:id` | roles:create or roles:edit, and permissions:assign | Create or edit a custom role (only permissions you hold) |
| `POST /roles/:id/duplicate` | roles:create, permissions:assign | Copy any role, system roles included |
| `DELETE /roles/:id` | roles:delete | Delete an unused custom role (409 when in use) |
| `GET /roles/:id/members`, `GET /roles/:id/history` | roles:view with employees:view or audit-logs:view | Who holds it; change history |
| `GET /employees?search=&status=&roleId=&page=` | employees:view | Directory with status, invitation status and projects |
| `POST /employees` | employees:invite | Add an employee directly with a temporary password |
| `GET /employees/:id`, `GET /employees/:id/access` | employees:view | Details; effective permissions per project |
| `PATCH /employees/:id` | employees:edit | Details and organisation role |
| `POST /employees/:id/projects`, `DELETE /employees/:id/projects/:projectId` | employees:edit (+ projects:manage-members to add) | Project assignments |
| `POST /employees/:id/suspend`, `/activate`, `/deactivate` | employees:deactivate | Account state |
| `POST /employees/:id/reset-password` | employees:edit | Set a temporary password |
| `DELETE /employees/:id` | employees:remove | Remove from the organisation |
| `GET, POST /invitations`, `GET /invitations/:id` | employees:invite | List, invite (emails the link), read |
| `POST /invitations/:id/resend`, `/revoke` | invitations:manage | New link (old one stops working); revoke |
| `POST /invitations/public/preview`, `/public/accept` | none (token in the body, rate limited) | Show and accept an invitation |
