# Organisations, roles, permissions and invitations

Every user belongs to one organisation. What a user can do comes from two roles:

- an **organisation role**, which grants organisation-scope permissions (administration, skills, creating projects, access to every project), and
- a **project role** in each project they are a member of, which grants project-scope permissions in that project only.

There are no hard-coded role checks. Every API route and MCP tool declares the permission keys it needs, and one service (`apps/api/src/rbac/rbac.service.ts`) decides. The web app reads the same permissions only to decide what to show; hiding a button never replaces a backend check.

## Permission catalogue

The catalogue lives in `packages/shared/src/tokens/rbac.ts` (`PERMISSION_CATALOG`). Each key has a module, a scope and a label. The Permissions screen in Administration shows the full list grouped by module.

| Module | Examples |
|---|---|
| Dashboard and reports | `dashboard:view`, `quality-insights:view`, `reports:view`, `reports:export` |
| Requirements and test design | `requirements:*`, `traceability:view/manage`, `scenarios:*`, `test-cases:*` (including `:approve`) |
| Test automation | `test-scripts:*`, `test-runs:view/execute/cancel`, `test-results:view` |
| Defects | `defects:*`, `defects:submit-to-github`, `defects:submit-to-azure-devops` |
| AI agents and skills | `ai-agents:*`, `ai-workflows:execute`, `ai-activity:view`, `ai-configuration:manage`, `skills:*` (organisation scope) |
| Integrations | `integrations:view/configure/disconnect`, `github:manage`, `azure-devops:manage`, `integration-credentials:manage` |
| Projects | `projects:view/edit/delete/manage-members/manage-settings`; organisation scope: `projects:create`, `projects:access-all` |
| Administration | `employees:*`, `roles:*`, `permissions:assign`, `invitations:manage`, `audit-logs:view`, `organisation:manage`, `organisation:manage-ownership`, `email-settings:manage` |

A role can only hold permissions of its own scope.

## Roles

System roles are defined in code and synced to the database at every API start, on organisation creation and by the seed. They cannot be edited or deleted, but they can be duplicated into a custom role.

| Organisation role | Permissions |
|---|---|
| Organisation Owner | Every organisation permission, including managing owners |
| Organisation Administrator | Every organisation permission except `organisation:manage-ownership` |
| Organisation Member | `skills:view`; project access comes from project roles |

| Project role | Permissions |
|---|---|
| Project Administrator | Every project permission, including deleting the project |
| Project Manager | Members, settings, approvals, reports, defect triage and raising, AI budget |
| QA Lead | Everything except deleting the project |
| QA Engineer | Design, automate and run tests, coverage analysis, log and edit defects |
| Developer | Read, run tests, create and edit defects |
| Viewer | Every `:view` permission |

Custom roles (either scope) can be created, edited, duplicated, activated, deactivated, and deleted when nobody holds them. Every change is recorded and shown in the role's history. A deactivated role grants nothing until it is reactivated.

## How a request is decided

1. The user must be active and an active member of an organisation. A suspended member is refused on the next request; existing access tokens stop working immediately and refresh is refused.
2. Organisation permissions come from the organisation role (only while that role is active).
3. A project must belong to the user's organisation; any other project is answered as **404**, so its existence is not revealed.
4. `projects:access-all` grants every project permission in every project of the organisation.
5. Otherwise project permissions come from the user's role in that project. No membership means no access.
6. In an archived project only view permissions remain, plus `projects:edit`, `projects:delete`, `projects:manage-members` and `projects:manage-settings` so it can be restored or cleaned up.

Nothing is cached, so a role or membership change applies on the next request. A missing permission returns **403** and is written to the audit log with the permission that was missing. The project comes from the route's `projectId` (a malformed id returns 400) or the `x-project-id` header.

`GET /organization/access?userId=&projectId=&permission=` and the Access control screen explain why a user has or lacks a permission.

## Safeguards

- **No escalation**: you can only grant permissions you hold yourself. This applies to creating or editing roles, assigning organisation roles and assigning project roles (project permissions require `projects:access-all` or the same permissions in that project).
- **Owners**: only someone with `organisation:manage-ownership` (the Owner role) can assign, change or remove an owner, or edit a role that grants it.
- **Last owner**: the last active owner cannot be demoted, suspended, deactivated or removed.
- **Self-lockout**: you cannot change your own organisation role, suspend, deactivate or remove yourself.
- **Cross-organisation**: every lookup is filtered by the caller's organisation; ids from other organisations behave as not found.
- **Suspend, deactivate, remove**: suspending holds organisation access and can be undone; deactivating closes the account (signs out everywhere, revokes personal access tokens) but keeps memberships for reactivation; removing deletes the organisation and project memberships, closes the account and releases the email so the person can be invited again. The audit history keeps the user id.
- **Platform skills**: skills shared by every organisation can only be activated, deactivated or rolled back by a platform administrator (`users.is_platform_admin`).

## Invitations

1. An administrator with `employees:invite` invites an email address with an organisation role and optional projects with project roles (both checked for escalation).
2. The API stores a SHA-256 hash of a random 32-byte token and emails the link `{APP_PUBLIC_URL}/accept-invitation?token=…`. `APP_PUBLIC_URL` falls back to `CORS_ORIGIN`, so set it to the public web address in hosted environments.
3. The invitee opens the link, sees the organisation, inviter, role and projects, sets a name and password and accepts. The account and memberships are created in one transaction and the token is used up.

States: **pending**, **accepted**, **expired** (after `INVITATION_TTL_HOURS`, default 72), **revoked**. Only one pending invitation per email and organisation is allowed (a partial unique index enforces it). Resending issues a new token and the old link stops working. Revoked, expired or used links answer 410. An invitee has no access until they accept.

If the email cannot be sent, the invitation is still created and the screen offers to resend; every attempt is listed in the delivery log.

## Email delivery (SMTP)

Configured per organisation in **Administration → Email configuration** by someone with `email-settings:manage`: host, port, security (SSL/TLS, STARTTLS, or none for localhost only), username, password, and sender name and address. **Send test email** checks the settings before or after saving.

- The password is AES-256-GCM encrypted with `ENCRYPTION_KEY`, never returned by the API (the screen only shows whether one is stored) and removed from error messages and logs.
- TLS 1.2 or later is required; `SMTP_TIMEOUT_MS` limits each connection.
- Any SMTP provider works; the form starts with Gmail's settings.

### Gmail

1. Turn on 2-Step Verification on the Google account that will send.
2. Create an App Password at https://myaccount.google.com/apppasswords (16 characters).
3. In Email configuration keep the Gmail defaults (`smtp.gmail.com`, port 587, STARTTLS; port 465 with SSL/TLS also works), enter the Gmail address as username and sender, paste the App Password and send a test email.

**What live delivery needs**: a Gmail (or other SMTP) account and its App Password entered on that screen, and `APP_PUBLIC_URL` set to the address people open the web app at. The automated tests use an in-process SMTP server, so they never send real mail.

## Upgrading an existing database

Migration `20261221120000_organizations_rbac` moves existing data into one organisation called "Default organisation":

| Old role | Organisation role | Project role |
|---|---|---|
| admin (first by creation date) | Organisation Owner, platform administrator | Project Administrator |
| other admins | Organisation Administrator, platform administrator | Project Administrator |
| qa_lead | custom "Lead" role (create projects, view employees, view, create and edit skills) | QA Lead |
| tester | Organisation Member | QA Engineer |

Projects, custom skills and audit entries move to that organisation. Existing projects keep no key and no owner until one is set on the project. The old `users.role` column and enum are removed. The migration was checked on a copy of a database with legacy users, projects and members before being applied.
