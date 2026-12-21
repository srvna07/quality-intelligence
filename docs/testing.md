# Testing

| Layer | Where | Run |
|---|---|---|
| Unit | `apps/api/src/**/*.spec.ts` (LLM client, prompt safety, connectors helpers, quality maths, graph routing, skill routing, skill content scanning, and the whole shipped skills library: sections, quality 80+, dependencies, and every routing sample) | `pnpm --filter @quality-intelligence/api test` |
| API integration and e2e | `apps/api/test/e2e/*.e2e-spec.ts`, real NestJS app, real PostgreSQL (`TEST_DATABASE_URL`), real Python runner | same |
| Web components and pages | `apps/web/src/**/*.test.tsx` with Testing Library | `pnpm --filter @quality-intelligence/web test` |
| Browser journeys and accessibility | `apps/e2e/tests` (Playwright + axe-core WCAG 2.1 AA) | `pnpm test:e2e` |
| Real model smoke test | `apps/api/test/smoke` | `pnpm --filter @quality-intelligence/api test:smoke` |

`pnpm test` runs the first three.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and push to `main`: lint, typecheck, format and web tests, then the build; the API suite against a PostgreSQL service with the runner and Chromium installed; `pnpm audit --prod --audit-level high`; and Docker builds of the API, web and gateway images. `codeql.yml` adds static analysis for TypeScript and Python, and Dependabot proposes dependency updates weekly.

## Doubles at the boundaries only

- **Model**: `test/helpers/fake-ai.ts` replaces `LlmService` with recorded, schema-valid fixtures from `test/fixtures`. Everything above it (skills, prompts, validation, jobs, persistence, LangGraph routing) runs for real. Tests also assert that prompts carry the untrusted-input policy.
- **Trackers**: the integrations e2e suite swaps `fetch` for in-process fakes of the GitHub and Azure DevOps REST APIs, including pagination, rate limits, auth failures, comments, relations and bug creation, so connectors, sync, duplicate detection and bug raising are exercised end to end.
- **Email**: invitation and test emails go to an in-process SMTP server (`smtp-server`), so the real nodemailer transport, TLS settings and password encryption are exercised without sending mail.
- **Browser**: the runner really runs pytest and Playwright against a small local page.

The e2e suite refuses to run unless the database name ends in `_test`, and empties it before each file.

## Security tests

Covered in the e2e suites: roles and permissions (`rbac.e2e-spec.ts`: every route declares a permission, protected system roles, custom role lifecycle and history, no privilege escalation, last-owner and self-lockout protection, suspension and role changes applying on the next request, effective-access explanations, organisation isolation, encrypted SMTP settings, invitations that are single-use, expire, can be revoked and resent, refuse duplicates and use `APP_PUBLIC_URL`), Skills Engine governance (review before non-admin and imported changes go live, project skills stay in their project, hostile skill content refused, routed skills recorded per AI job), project isolation (members, non-members, leads, MCP tokens), AI budgets and cost, secret redaction in prompts, release readiness gates, role checks and audited denials, login lockout and audit entries without passwords, tokens never returned by integration endpoints, encrypted storage, MCP token rejection (missing, revoked, expired, deactivated user), read-only MCP tools, planner tool allow-list, and prompt-injection sanitising.

## Known environment limits

Five API tests need Chromium (real runs, healing rerun, dashboard pass rate, readiness check, and a queued-run stop that depends on run timing). They pass where Playwright's Chromium is installed.
