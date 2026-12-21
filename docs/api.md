# API

Base path: `/api/v1`. Swagger UI at `/api/docs` when `SWAGGER_ENABLED=true`.

## Auth and context

- `POST /auth/login` returns an access token and sets an HttpOnly refresh cookie. Send `Authorization: Bearer <token>`.
- `POST /auth/refresh`, `POST /auth/logout`.
- Project-scoped routes need `x-project-id` (and `x-environment-id` where an environment matters). The caller must be a member of that project, or an admin; otherwise the API answers 403 and records the attempt in the audit log.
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
| `GET /projects/:id/members` | member | Project members |
| `GET /projects/:id/members/candidates` | projects.manage | Active users who can be added |
| `POST /projects/:id/members`, `DELETE /projects/:id/members/:userId` | projects.manage | Add or remove a member |
| `GET /ai-jobs/budget` | member | Monthly token budget and use |
| `PUT /ai-jobs/budget` | projects.manage | Set the project's budget (`null` uses the default) |
| `GET /quality/release-readiness` | member | Gates, verdict and risk-ranked regression list |
| `GET /quality/approvals` | member | Everything waiting for review |
| `GET, POST /users`, `PATCH /users/:id` | users.manage | User administration |
| `POST /users/:id/deactivate`, `/reactivate`, `/reset-password` | users.manage | Account state |
| `POST /account/password` | signed in | Change own password |
| `GET, POST /account/tokens`, `DELETE /account/tokens/:id` | signed in | Personal access tokens for MCP |
| `POST /mcp` | personal access token | MCP server (see [mcp.md](mcp.md)) |

`GET /requirements` also accepts `source`, `integrationId` and `workItemType` filters.

The existing endpoints (projects, environments, requirements, test design, scripts, runs, audit, dashboard, Azure DevOps import) are unchanged.

### Skills

The Skills API adds a dashboard, tool registry, routing preview, library evaluation, custom and imported skills, review (approve or reject), usage and quality per skill, and export. Non-admin edits to shared skills now wait for an admin's review, and only admins can switch off a platform skill. The full list is in [skills-engine.md](skills-engine.md#api).
