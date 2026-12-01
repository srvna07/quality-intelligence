# Quality Intelligence build report

## Morning summary

Last update 04:15 IST. The 2-hour task list is near the end of section "Your 2-hour task list".

- **Task 1, "Unable to reach the server": fixed.** The root cause was that the API was not running: your old `pnpm dev` from 23:02 still held port 6001, and the new run's web failure stopped its API. Long AI calls now run as background jobs that the page polls. The error message names the API address. `pnpm dev` no longer stops the API when web fails. Verified on your exact Cricbuzz case (4 scenarios, about 11 s).
- **Task 2, loader: done.** The "Qi" mark only, with a letter-shaped navy-to-teal glow, a glass sheen and a breathing scale. It respects reduced motion and is used for session restore, routes, project switch and every AI wait. Screenshots are in `docs/screenshots/loader/`.
- **Task 3, real pipeline:**
  - negative: passed end to end.
  - multistep: deliberately failed, then the healing proposal appeared.
  - form: reached script generation; the dev API's watch-mode restart killed the job, and the same generation succeeds on a stable API in 48 s.
  - Steps now stream live through a `step` fixture, with the skills updated.
  - Mocked CI journeys were updated for all three styles.
- **Please do:**
  1. `Stop-Process -Id 22348,23168,19184` (your old dev session, which I was not allowed to stop), then `pnpm dev`.
  2. `pnpm --filter @quality-intelligence/api db:migrate` for the new run-duration index.
- **Open items:**
  - AI jobs live in API memory, so a restart loses them; database-backed jobs are next.
  - NestJS 11, React Router 7 and Zod 4 upgrades.
  - No separate worker container.
  - A light logo variant for dark mode.

## Overnight brief (source of truth for every resumed run)

Work autonomously until 08:00 IST on 2026-12-01. Never stop to ask. If blocked, make the safest reasonable choice, log it here, and continue. Resume from this file.

- Stage A: build Phases 1 to 6 (projects and environments; requirements and Azure DevOps; skills with versions, diff and rollback; Gemini pipeline requirement → analysis → scenarios → test cases with retries and backoff and review, edit, approve UI; scripts with Playwright MCP planner, pytest generator and healer with diff approval; isolated Python runner with CDP screencast and logs over WebSocket, trace, screenshots, video, run history).
- Stage B: code quality and security review (duplication, hardcoded values, any types, dead code, Zod on all input, consistent errors and logs, indexes, N+1, authz and project scoping, encrypted secrets, rate limits, helmet, CORS, no secrets in logs or responses).
- Stage C: tests. API unit plus e2e for every endpoint (success, 400, 401, 403, 404). Web component tests. Playwright e2e for every journey. Gemini and Azure mocked with fixtures; one real Gemini smoke test only if the key is set. axe-core checks. All green.
- Stage D: product QA self-review through a real browser (states, validation, keyboard, a11y, responsive, long text, pagination, double submit, refresh mid-flow, AI timeouts and bad JSON).
- Stage E: roles (admin, QA lead, tester), audit log, health and readiness, structured logs with request IDs, graceful shutdown, Docker Compose (api, web, worker, postgres), README.
- Stage F: UI and UX polish at 1440, 1024 and 768 widths: breadcrumbs, project and env switcher, env badge (prod in warning color), pipeline stepper with counts, tables with search, filter, sort, pagination, bulk actions and drawers, AI progress and diff with accept, edit, reject and an AI generated label, runner split view, dashboard KPIs and accessible charts, empty states, toasts, retryable errors, unsaved changes guard, WCAG AA, dark mode, favicon and page titles.
- Improvement loop until 08:00 IST: pick the 3 weakest areas, fix, extend tests, run lint, typecheck, build and tests, retest end to end, log the loop.
- Rules: no code comments; nothing hardcoded that belongs in shared or config; no duplication; secrets only in .env with placeholders in .env.example; never commit or push; never touch files outside this repo; never drop or reset any database except the local test database; lint, typecheck, build and tests pass at the end of every stage. GEMINI_MODEL=gemini-3.8-flash and GEMINI_API_KEY come only from the validated config and are never logged or sent to the web app.

## Log

### Phase 1: Projects and environments (done)

- Prisma `Project` (name, auto slug, domain, description) and `Environment` (dev, qa, uat, prod; base URL; test username; AES-256-GCM encrypted test password).
- Endpoints: `GET/POST /projects`, `GET/PATCH/DELETE /projects/:id`, `POST/PATCH/DELETE /projects/:id/environments/:envId`.
- `ProjectContextGuard` reads `x-project-id` and `x-environment-id` and checks the environment belongs to the project. The web sends both on every call from Redux (persisted to localStorage).
- Selection page is the first screen after login. New project dialog picks environments as tiles; URLs are built from the domain (`https://<env>.<domain>`, prod uses the bare domain) and stay editable.
- Changes requested during the run: slug removed from the UI (generated on the server, unique with `-2` suffixes); domain field added; delete for projects and environments behind confirmation (project delete requires typing the name).
- Verified live: validation errors, 409 on duplicate environment, password stored as `v1:iv:tag:ciphertext`, `hasTestPassword` only, cascade delete.

### Phase 2: Requirements and Azure DevOps (done)

- Prisma `Requirement` (title, description, acceptance criteria, priority, tags, source, externalId, externalUrl; unique per project and external ID) and `AzureDevOpsConnection` (org URL, project, encrypted PAT).
- Decision: Azure DevOps REST API, not `@azure-devops/mcp`. The MCP server authenticates with an interactive Azure login for one person; this API needs a per-project PAT without any interactive step. REST with WIQL plus `workitemsbatch` covers import by query and by IDs, with fewer moving parts.
- Organization URL restricted to `https://dev.azure.com/<org>` or `https://<org>.visualstudio.com` (prevents pointing the server at arbitrary hosts). Requests time out after 20 s, never follow redirects, and log only the status code.
- Imports keep only User Story, Product Backlog Item and Requirement types, convert HTML to text, map priority 1 to 4, split tags, and upsert so a re-import updates instead of duplicating.
- Verified live: context guard 400 and 404, CRUD and search, Azure validation, unconnected import, and a real call to dev.azure.com with a fake PAT returning a clean 502.
- Not verified: a successful import. Needs your organization URL, project and a PAT with Work Items (Read).

### Phase 3: Skills management (done)

- `/skills` folder with five SKILL.md files and `shared/qa-standards.md`. Each has frontmatter (name, description, outputSchema), rules and one example. Every example is validated against its shared Zod output schema.
- Prisma `Skill` (kind skill or standard, isActive, activeVersionId) and `SkillVersion` (version number, content, outputSchema, changeNote). No delete endpoint exists.
- Every edit creates a new version and makes it active. Rollback points the skill at an earlier version. Deactivated skills make the AI step that needs them refuse with a clear message.
- Seed loads `SKILLS_DIR` and only creates missing skills, so edits are never overwritten.
- UI: Skills nav item, list page (kind, version, active chips), detail page with View (markdown preview), Edit (CodeMirror markdown editor, change note, save as new version), Version history (view, compare with active as a line diff, roll back), activate and deactivate.
- Verified live: 6 skills seeded at v1, bad frontmatter 400, unknown outputSchema 400, edit creates v2 and activates it, rollback to v1 leaves v1 active of 2, deactivate and activate, no delete route (404).
- Gemini model note: `GEMINI_MODEL=gemini-3.8-flash` is set as you asked. I could not confirm that exact model ID exists; if Gemini returns "model not found", change only that env value.

### Phase 4: AI generation (done, AI calls verified with mocks only)

- `GeminiService` (`@google/genai` 3.6.1). Key and model only from the validated config; the key is never logged or returned. JSON mode with a 120 s timeout per call, 3 attempts, exponential backoff with jitter, retry on timeouts, 408, 429 and 5xx. Zod validation failures are fed back to the model on the next attempt. Non-retryable errors (bad key, unknown model) fail fast with a clear message. Missing key returns 503 "AI is not configured" before any retry.
- System prompt for each step = active qa-standards + active skill version. The skill's `outputSchema` must match the step or the step refuses (400).
- Pipeline: requirement → analysis (stored per run) → scenarios (draft) → approval → test cases (draft) → approval. Regenerating replaces only AI drafts; approved, rejected and edited items stay.
- Double submit: an in-memory lock per requirement or scenario returns 409 while a generation runs (single API instance; noted as a gap for multi-instance).
- Endpoints: `GET/POST /requirements/:id/analysis`, `POST /requirements/:id/scenarios/generate`, `GET /test-scenarios`, `PATCH /test-scenarios/:id`, `POST /test-scenarios/:id/status`, `POST /test-scenarios/:id/test-cases/generate`, `GET /test-cases`, `GET/PATCH /test-cases/:id`, `POST /test-cases/:id/status`. Generation endpoints are rate limited.
- Web: requirement picker kept in the URL (survives refresh), analysis card, scenario cards with status, priority, type and "AI generated" chips, approve, reject, reopen, edit dialog, approve all drafts, generation stepper with progress, skeletons while loading, test case cards with numbered steps and test data, full edit dialog with step and test data rows, status filter.
- Decision: a separate local test database `quality_intelligence_test` holds all my test data. Your dev database (with your Cricbuzz project) is not touched by tests.
- Needs your input: `GEMINI_API_KEY` is empty, so no real Gemini call was made. Everything AI-related is verified through mocks.

### Phase 5: Test scripts with Playwright MCP (done; AI steps verified with mocks only)

- Planner: the API starts the official `@playwright/mcp` 0.0.86 server over stdio (headless, isolated, `--allowed-origins` set to the environment origin) and lets Gemini drive the browser through function calling, limited to 11 browser tools, at most 30 steps. Credentials are never sent to Gemini: the model types `{{TEST_USERNAME}}` and `{{TEST_PASSWORD}}`, the API substitutes real values only when calling the browser, and the password is redacted from anything sent back. Off-origin navigation is blocked twice (API guard and MCP flag). The MCP child process gets a minimal environment (no API secrets).
- Generator: `playwright-python-script` skill writes one pytest file with page objects and `get_by_role` locators from the exploration log. Output is Zod-validated and rejected (then retried with feedback) if it contains `time.sleep` or `wait_for_timeout`.
- Healer: reads the failed run's `trace.zip` (last 15 actions and the failing call), the failure message and traceback, re-explores with Playwright MCP, then the `test-healing` skill proposes a full corrected file. Proposals are shown as a diff and only become a new version when approved.
- Versions: every generate, heal and manual edit is a new numbered version with its source (AI generated, AI healed, edited by hand), notes and exploration log.
- Verified live without AI: MCP server starts with repo-local Chromium, navigation works, off-origin navigation is blocked; trace reader extracts the failing `expect` from a real trace.
- Decision: browsers live in `.playwright-browsers/` inside the repo (`PLAYWRIGHT_BROWSERS_PATH`), so nothing is written to your user profile.

### Phase 6: Test runner with live preview (done)

- `apps/runner`: Python worker (pytest 8.4, Playwright 1.65) run as one process per run with its own output folder, browser context, video, trace and environment variables, so runs are isolated. It streams JSON events (CDP `Page.startScreencast` frames, browser console, steps, failure, artifacts) on a dedicated duplicate of stdout so pytest output capture cannot swallow them.
- API `RunnerService`: queue with `RUNNER_MAX_CONCURRENCY`, `RUN_TIMEOUT_SECONDS` hard timeout, stop (kills the whole process tree), password redacted from logs, results persisted, interrupted runs marked as errors on restart, all runs stopped on shutdown.
- WebSocket `/api/v1/live?token=&runId=` (Nest `@nestjs/platform-ws`): validates the JWT and user, replays a backlog on connect (works after a page refresh), then streams status, logs, frames, steps and artifacts.
- Endpoints: `POST /test-runs`, `GET /test-runs` (paginated, status filter), `GET /test-runs/:id`, `POST /test-runs/:id/stop`, `GET /test-runs/:id/artifacts/:name` (only names recorded on the run; traversal returns 404).
- Web: run history table with status filter and pagination (auto refresh while runs are active), run detail split view: live screencast then recorded video, logs, steps, failure, one-click downloads for trace, video and screenshots, Stop, Heal with AI.
- Verified live on the test database: a passing and a failing run executed concurrently against https://demo.playwright.dev/todomvc, events streamed over the socket (frames, logs, steps, artifacts, done), final statuses passed and failed, failure message captured, artifact download 200, traversal 404, bad socket token closed with 1008, healing a passed run 400, healing a failed run reached the AI step (503 without a key).

## Stage A result

All six phases built. Lint, typecheck, build and Prettier pass across the monorepo.

## Stage B: code quality and security (first pass done)

- Authorization on every endpoint: all controllers use `JwtAuthGuard`; project data additionally needs `ProjectContextGuard` (the environment must belong to the project) and every query is filtered by `projectId`. Role checks via `@RequirePermission` (see Stage E).
- Secrets: environment passwords and Azure PATs are AES-256-GCM encrypted at rest and never returned; Gemini key only in config; runner logs and failures have the test password redacted; MCP and runner child processes receive a minimal environment (no API secrets); audit log stores routes and ids, never bodies; error summaries log type and code only.
- Input validation: every body, query and param goes through shared Zod schemas or `ParseUUIDPipe`. WebSocket query params are validated; artifact names must match a recorded artifact.
- Rate limits: login, AI generation, script generation, healing and run creation, with the limit in config (`RATE_LIMIT_MAX_REQUESTS`).
- helmet and CORS (single configured origin with credentials) applied through one shared `configureApp()` used by `main.ts` and the tests.
- Indexes: every list query has a matching index (project and date, project and status, foreign keys); list endpoints use `include` instead of per-row queries (no N+1); the audit page loads user emails in one extra query.
- Removed duplication found during the pass: shared form error helpers, `StringListField` for chip inputs (tags, preconditions, criteria), `toneChipSx`, `PageHeader`, `FormDialog`, `ConfirmDialog`, `DiffView`, `CodeEditor`, app setup, and the seed runner shared by the seed script and the tests.

## Stage C: automated tests (API done; web and browser e2e below)

- API: Vitest + Supertest, 8 files, 55 tests, all passing (22 unit, 33 end to end).
  - Unit: AES-GCM round trip and tamper detection, HTML to text, slugs, error summaries that never include messages, in-flight lock, skill document parsing, every SKILL.md example validated against its schema, trace reader, Gemini retry with validation feedback, transient retry and give up, fail fast on 400, refuse without key.
  - End to end on the local test database (reset at the start of each suite, refuses to run unless the database name ends in `_test`): auth (login, refresh rotation, logout, 400, 401), projects and environments (create with environments, encryption at rest, unique slugs, validation, 403 by role, 404, 409), health, readiness and request ids, audit log (admin only), requirements (context guard 400 and 404, CRUD, search, validation), Azure DevOps (role, host restriction, encrypted PAT, import by query and ids with recorded responses, Basic auth header, re-import updates, 502 on rejection), skills (versioning, rollback, activation, invalid documents, 403, 404, no delete), the full AI pipeline with recorded Gemini fixtures (analysis, scenarios, regenerate keeps approved items, approval before cases, AI failure saves nothing, script generation and versions), and a real Python runner run against a local page: live WebSocket events, failure capture, artifacts, healing proposal approved by a QA lead (tester gets 403), rerun passes, run history paging, stop.
- Decision: Gemini and Azure are mocked at the provider and `fetch` level with fixtures in `apps/api/test/fixtures`. No real Gemini smoke test ran because `GEMINI_API_KEY` is empty.

## Stage E: enterprise readiness (API done)

- Roles: `admin`, `qa_lead`, `tester` on users (existing accounts migrated to admin; new users default to tester). Permissions in shared tokens: admin everything; QA lead manages projects, environments, the Azure connection and skills, and approves scenarios, test cases and fixes; tester reads, writes requirements, generates, edits and runs. The web hides actions a role cannot perform.
- Audit log: global interceptor records every successful POST, PUT, PATCH and DELETE (user, project, action, route, entity id, status, request id). `GET /api/v1/audit-logs` for admins.
- Health: `GET /health` (liveness) and `GET /health/ready` (database, runner Python, browsers), outside the API prefix.
- Structured logs: `LOG_FORMAT=json` gives one JSON object per line with the request id; `x-request-id` is accepted (validated) or generated and returned on every response; one access log line per request without query strings.
- Graceful shutdown: shutdown hooks close Prisma, stop all runs (process trees killed) and close sockets; runs interrupted by a crash are marked as errors on the next start.

### Stage E: Docker images (done)

- The API image failed twice. First, `npx prisma` downloaded Prisma 8 because the CLI was a dev dependency. `prisma` now sits in `dependencies` (pinned to 5.22.0), and both the Dockerfile and the entrypoint call `./node_modules/.bin/prisma`. Second, Playwright's bundled node needs `libatomic1`, which is now installed in the runtime stage.
- Both images now build. Inside the API image: `dist/main.js`, the compiled seed, the runner venv and chromium are present, and no `.env` is baked in.
- Decision: the Python worker runs inside the API container. There is no separate `worker` service, because the runner is a child process of the API and shares its run artifact volume. Splitting it out would need a queue and is logged as an open item.

## Stage C: web component tests and browser e2e (done)

- Web: Vitest, jsdom and Testing Library (`apps/web/vitest.config.ts`, `pnpm --filter @quality-intelligence/web test`). 6 files and 14 tests:
  - ConfirmDialog: typed confirmation, error and cancel.
  - DiffView: added, removed and unchanged lines.
  - PipelineStepper: counts and navigation.
  - RunTrendChart: accessible data table.
  - Colour mode: default, toggle and persistence.
  - Unsaved-changes guard.
  - API error mapping.
- Browser e2e: new package `apps/e2e` (Playwright Test 1.65.1 with `@axe-core/playwright`), run with `pnpm test:e2e`.
  - Playwright starts the real web app (port 6021) and an API on port 6022. The API is `apps/api/test/e2e-server.ts`: the real AppModule with Gemini and the MCP browser replaced by the same fixture fakes as the API tests. It runs on the local test database, which is reset on start (and only if its name ends in `_test`).
  - The tests reuse the repo's chromium-1255, the web `messages` and the shared tokens, so there are no copied strings.
  - Journeys covered:
    - Auth: wrong password, login page a11y, sign in, session kept on refresh, sign out, anonymous redirect.
    - Projects: create through the UI with domain-derived URLs, open, then delete with typed confirmation; the invalid form stays open; a tester sees no manage or delete actions.
    - Full pipeline through the UI: requirement, AI scenarios, approve all, AI test cases, approve, AI script, script page.
    - Runner: a real Python run from the script page, with live logs, a finished status and the history list.
    - Skills: a QA lead edits a skill, saves v2 and sees it in history; a tester gets read-only access.
    - Dark mode: persists across reload and passes axe.
    - Responsive: projects, dashboard, requirements, scenarios and skills at 1440, 1024 and 768 with no horizontal overflow, with screenshots saved to `docs/screenshots/`.
  - axe-core (WCAG 2.1 A/AA; serious and critical findings fail the test) runs on every page in those journeys.
- Real a11y bugs that axe found and that are now fixed:
  - Pastel text tones were below 4.5:1 (3.5 to 3.9). All six were darkened to about 4.8:1 on their tinted backgrounds.
  - Sidebar list items were not inside a list.
  - The project switcher's tooltip replaced its visible name.
  - The CodeMirror editor had no accessible name.
  - Loading spinners had no label (now a theme default).
  - Scrollable log, failure and diff blocks were not keyboard focusable.
  - The editor scrolled horizontally; lines now wrap.

## Stage F: UI and UX polish (in progress)

- Dark mode:
  - `createAppTheme(mode)` in shared, with a dark palette in which pastel tones become deep tints with light text (every tone is at least 5.9:1).
  - `ColorModeProvider` in the web: the stored choice wins, otherwise `prefers-color-scheme`. The choice is stored under `COLOR_MODE_STORAGE_KEY`.
  - A sun/moon toggle sits in the top bar, and `color-scheme` is set on the document.
- Unsaved-changes guard: `useUnsavedChangesGuard` warns before unload while a skill or script editor has unsaved changes.
  - Decision: in-app navigation is not blocked, because the app uses `BrowserRouter`, not a data router, so `useBlocker` is unavailable. Moving to a data router is logged as an open item.
- Top bar at 768 px: the project switcher name now ends in an ellipsis instead of overlapping the environment badge.
- React Router v7 future flags are enabled (this removes the console warnings).
- Project cards are `article` landmarks named after the project.
- Already done before this stage: breadcrumbs, project and environment switcher, environment badge (prod in warning), pipeline stepper with counts, dashboard KPIs with an accessible chart, AI progress, diff and "AI generated" label, runner split view, toasts, empty states, page titles and favicon.
- Scripts list search: a shared `SearchField` is used by requirements and scripts, with a no-matches message.
- Found during the gate: `apps/api` had no `test` script, so `pnpm test` silently skipped the API suite. It now runs `vitest run` (56 tests pass).
- Gate after Stage C and F: format, lint, typecheck and build pass; API 56 tests and web 14 tests pass; browser e2e 15 journeys pass in 6.3 minutes.
- Run history sorting: the Started and Duration headers are sortable (`TableSortLabel`, `aria-sort`, kept in the URL). The API takes `sort` (`createdAt` or `durationMs`) and `order` from the shared Zod schema; runs without a duration are listed last, with id as a tie-breaker. New index `test_runs(project_id, duration_ms)` (migration `20261201090000_run_duration_index`). It has been applied to the test database only; your dev database gets it on the next `pnpm --filter @quality-intelligence/api db:migrate`. Covered by an API e2e test (order and 400 on an unknown field) and the runner browser journey.
- Dashboard recent runs now take the list defaults from the shared schema instead of repeating them.
- Accepted: three `react/no-array-index-key` lint warnings remain on append-only ordered step lists (test case steps, run steps, exploration log). Their position is their identity.

## Stage D: product QA self-review (first pass done)

Reviewed in a real browser through the Playwright journeys plus screenshots at 1440, 1024 and 768.

- Fixed: opening Test Cases from a scenario left the Requirement picker empty. The link now carries the requirement, and the query parameter names live in one place (`TEST_DESIGN_PARAMS` in `config/routes.ts`) instead of being duplicated in two pages. The pipeline e2e now asserts the prefilled requirement.
- Fixed: the dashboard pipeline stepper wrapped unevenly (3 + 2 with stray arrows) at tablet widths. It now uses a grid: 2 columns on phones, 3 on tablets and 5 with arrows on desktop.
- Fixed: the trend chart drew 30 empty bars when there were no runs. It now says "No runs yet." (web test added; 15 web tests now).
- AI failure: a new e2e journey forces a Gemini failure through a test-only marker in the fake (`apps/api/test/helpers/ai-markers.ts`). The page shows the AI error message, saves no scenarios, keeps Generate enabled to retry, passes axe, and after a refresh keeps the selected requirement with nothing saved.
- Checked and fine: long titles wrap in cards; forms and generate buttons are disabled while pending (no double submit); a session survives refresh; anonymous visits redirect to login; invalid forms stay open with `aria-invalid`; role-based actions are hidden for testers.

## Improvement loop 1

The three weakest areas after Stages A to F, and what was done:

1. **No real-AI check.** Added an opt-in smoke test, `pnpm --filter @quality-intelligence/api test:smoke` (`apps/api/test/smoke/gemini.smoke-spec.ts`, config `vitest.smoke.mts`). It loads the real `qa-standards` and `requirement-analysis` skills, calls Gemini with the configured model and validates the answer against the shared `requirementAnalysisOutputSchema`. It is skipped when `GEMINI_API_KEY` is empty (as now) and is kept out of `pnpm test`, so the normal suite never calls the network or spends quota. The key is only read by the validated config and never printed.
2. **The unsaved-changes guard only covered closing the tab.** The web app now uses a data router (`createBrowserRouter` + `RouterProvider`, all v7 future flags on), so `useBlocker` works. The new `UnsavedChangesPrompt` (skill and script editors) shows an accessible "Leave without saving?" dialog (Stay / Leave) for in-app navigation and still guards reload and close. New browser journey: unsaved edit → navigate → prompt (axe clean) → Stay keeps the draft → Leave goes to the dashboard.
3. **The containers had never been run.** Ran the API image standalone against the local test database on a spare port. `/health/ready` reports database, runner and browsers ok; validation returns 400; logs are JSON with request ids; inside the container the runner venv imports pytest and Playwright. (A first attempt reported the runner as missing, but that was Git Bash rewriting `/app/...` paths in the `docker run` arguments, not an image problem. Compose reads paths from YAML and is not affected.)

Decision, kept: there is no separate `worker` container. Runs stream live frames and logs through the API's in-process event hub to the WebSocket. Splitting the runner into its own service would need a queue and cross-process pub/sub (for example Postgres LISTEN/NOTIFY or Redis), and that is too large a change to make safely unattended. It is listed as an open item.

Gate after loop 1: format, lint (0 errors), typecheck and build pass; API 57 tests, web 15 tests, browser e2e 17 journeys, all passing.

## Improvement loop 2

1. **Web container security headers.** In nginx, an `add_header` inside a `location` block drops every header set at server level, so `/assets/*` was served without `nosniff` or `X-Frame-Options`. All headers now live in `apps/web/security-headers.conf`, included at server level and in the assets block, with `always`.
   - New headers: a Content-Security-Policy (`default-src 'self'`, `script-src 'self'`, `connect-src 'self'` plus only the API origin and its `ws:` twin, filled in from `VITE_API_URL` at image build; `frame-ancestors 'none'`, `object-src 'none'`, `img-src`/`media-src` allow `data:`/`blob:` for live frames and recordings), `Permissions-Policy`, and `server_tokens off`. `nginx -t` runs during the image build.
   - Verified: ran the production API image (on the test database) and the production web image together, then signed in and refreshed through Playwright. There were no CSP violations, deep links return 200, and the headers are present on HTML and assets.
2. **One large bundle.** All pages are now lazy loaded (`React.lazy` + `Suspense` with an accessible `PageLoader`), and vendor code is split into stable chunks (`react`, `mui`, `editor`, `markdown`).
   - Before: every page and library sat in the entry chunk, and Vite warned it was over 500 KB. It was not measured, because the warning was the trigger. After lazy loading alone, the entry was 703 KB. After the vendor split: entry 173 KB, plus `react` 292 KB and `mui` 395 KB, which are cached across deploys.
   - The CodeMirror `editor` chunk (672 KB) and `markdown` chunk (168 KB) now load only on the skill and script pages. Vite still warns about the editor chunk; this is accepted because it is on demand.
3. **Untested requirements UI and a hidden a11y bug.**
   - New browser journey (as a tester): an empty save shows the field error, add with acceptance criteria and a tag, double-click Save creates exactly one record, search narrows the list, a no-match search shows the message, edit, then refresh. axe runs on the dialog and the list.
   - Reading the card code showed that imported (Azure DevOps) requirement cards put the "Open in Azure DevOps" link inside a `role="button"` card. That is a nested-interactive WCAG failure, and it was never rendered in e2e. The link is now a sibling positioned over the card. New component test: the link is not inside the button, clicking the link does not open the editor, and clicking the card does.

Gate after loop 2: format, lint (0 errors), typecheck and build pass; API 57 tests, web 16 tests, browser e2e 18 journeys, all passing.

## Improvement loop 3

1. **Load errors could not be retried, and every failure was retried 3 times by default (including 401, 403 and 404).**
   - All ten load-error spots now use a shared `LoadErrorAlert` with a Retry action that shows "Retrying…" and is disabled while the request is in flight.
   - Queries now retry only network errors and 5xx responses, at most twice (`shouldRetryQuery`), so a 404 or 403 shows at once instead of after about 7 seconds of retries.
   - Tests: component and unit tests for both, plus a browser journey where the requirements API returns 503 until Retry is pressed.
2. **The audit log had no UI.** Added a new "Audit Log" page:
   - The nav item is shown only to roles with `audit.read`, through a generic `permission` field on nav items in shared tokens.
   - It is a paginated table of the current project's changes (when, user, action, method and route, status, request id).
   - It has an empty state, a retryable error and a no-access message for direct links.
   - Browser tests: an admin sees the `POST /api/v1/requirements` entry (axe clean); a tester sees no nav item and gets the no-access message.
3. **The healing flow was only tested at API level, and its UX was weak.**
   - After "Heal with AI", the app now shows "Fix proposal ready for review" and opens the script directly on the Healing tab (`?tab=healing`, tab names in `config/routes.ts`). Before, it landed on the Code tab with no feedback.
   - The runner journey now covers: real run fails → Heal → proposal with root cause (axe clean) → Apply fix → v2 → history sorting.
- Also: the table container style is shared (`tableContainerSx`) instead of being private to the runner page.

Gate after loop 3: format, lint (0 errors), typecheck and build pass; API 57 tests, web 20 tests, browser e2e 21 journeys, all passing.

## Improvement loop 4 (accessibility depth)

New spec `apps/e2e/tests/a11y-sweep.spec.ts`: it visits every nav page of a fresh, empty project in light and dark mode and runs axe on each, and it runs a keyboard-only journey. Screenshots go to `docs/screenshots/empty-dark-*.png`.

1. **Duplicate page headings.** Empty-state cards rendered their title as a second `h1` under the page's own `h1`. They are now `h2` (section-sized), which also looks more balanced.
2. **Dialogs lost focus when opened from the keyboard.** MUI's open transition moved focus to the dialog container, overriding `autoFocus`, so keyboard users had to tab into the form. `FormDialog` now focuses the first editable field once the transition ends, unless a field already has focus. This fixes every form dialog: projects, environments, requirements, scenarios, test cases and Azure import. The keyboard journey checks this: focus a nav link, press Enter, focus a card, press Enter, and the title field has focus; Escape closes the dialog and returns focus to the card.
3. **Dark mode had only been checked on the dashboard.** All eight pages now pass axe (WCAG 2.1 AA, serious and critical) in both themes in their empty states, on top of the populated pages already covered by the journeys.

Open item for you: the logo mark is dark navy and has low contrast on the dark-mode top bar. You asked for the logo with no background, so I left it. A light variant of the logo for dark mode would fix it.

Gate after loop 4: format, lint (0 errors), typecheck and build pass; API 57 tests, web 20 tests, browser e2e 24 journeys, all passing.

## Improvement loop 5 (API coverage and dependencies)

1. **Every endpoint, systematically.** The brief asks for 200, 400, 401, 403 and 404 on every endpoint, and coverage was uneven: the scripts list and the healing proposals list had no test, and run detail had no status assertions. New table-driven `apps/api/test/e2e/endpoint-matrix.e2e-spec.ts` (115 tests). All of them passed on the first run apart from logout (see below), so no authorization gaps were found. It covers:
   - 401 without a token on all 50 protected endpoints.
   - 400 without the project context headers on all 33 project-scoped endpoints.
   - 404 for unknown ids on 13 detail and action endpoints.
   - 400 for malformed ids.
   - 403 for QA leads on admin-only endpoints and for testers on every lead or admin action.
   - 200 for the project's scripts list.
   - Logout is deliberately not behind the access token: it works from the refresh cookie and is idempotent (204 even with no session). This is now asserted explicitly.
2. **Known-vulnerable dependencies.** `pnpm audit --prod` reported 30 advisories (14 high), all transitive. Patched versions are now pinned within the same major through root `pnpm.overrides`: `body-parser@1` ≥1.20.6, `js-yaml@4` ≥4.1.1, `lodash@4` ≥4.18.0, `multer@2` ≥2.3.0, `qs@6` ≥6.15.2, `ws@8` ≥8.20.1. 6 remain, and each needs a major upgrade:
   - `@nestjs/core` (fixed in 11): moderate. Needs the NestJS 10 → 11 migration.
   - `file-type` (21): moderate. Only used by Nest's file-upload validators, and the API has no upload endpoints.
   - `react-router` (7): moderate. The open redirect needs user-controlled `<Link>`/`navigate` targets, but the app only navigates to constant routes and server ids. The SSR issue does not apply to a client-side app.
   - `zod` (4): high, memory exhaustion on oversized collections. Mitigated by Express's 100 KB JSON body limit and `.max()` limits on every array in the shared schemas.
   - Open item: plan the NestJS 11, React Router 7 and Zod 4 upgrades. They are breaking changes and should not be done unattended.

Gate after loop 5 (rebuild requested by you): format, lint (0 errors), typecheck and build pass; API 172 tests (57 + 115 matrix) and web 20 tests pass. **Browser e2e: 23 of 24 passed and 1 failed.** The first test of the run (light-mode accessibility sweep) timed out at sign-in on a blank page. Cause: the `pnpm install` for the dependency overrides cleared Vite's dependency cache, and the first test hit the dev server while it was still re-optimising and reloading. This was a harness cold-start problem, not an app regression.
- Fix: `signIn` now waits up to 60 s for the login form and for the first lazily loaded page (`COLD_START_TIMEOUT_MS`). The repo browser path setup moved into `support/env.ts` (`useRepoBrowsers`). A browser-based global warm-up was tried and dropped, because Playwright resolves its browser path before global setup can change it.

## Your 2-hour task list (started 02:20 IST)

### Task 1: "Unable to reach the server" on Test Scenarios (fixed)

**Root cause.** Nothing was listening on port 6002, so the API was not running. The web app reports any network-level failure as "Unable to reach the server".
- Your `pnpm dev` from 23:02 the night before was still running in the background: a stale Vite on 6001, a `nest start --watch` API watcher, and the parent pnpm. The new `pnpm dev` then failed on "Port 6001 is already in use".
- `pnpm --parallel` stops all packages when one fails, so the new API was killed along with web.
- Overnight, the old API watcher's app had stopped. `nest --watch` stops serving when a rebuild fails part-way while files are being edited, and later two watchers raced for port 6002 with `EADDRINUSE`.
- With the API running, your exact case (Cricbuzz, Production, "Quick Access section") generated 4 scenarios in about 11 s with real Gemini. So Gemini, CORS and the proxy were not at fault.

**Fixes:**
1. **Long AI calls are now background jobs with polling.**
   - New `AiJobsModule`: `POST` analysis, generate scenarios, generate test cases, generate script and heal now return `202` with an AI job. The web polls `GET /api/v1/ai-jobs/:id` every 1.5 s (`runAiJob`).
   - Before this, a request could exceed Node's default 300 s request timeout: script generation runs up to 30 MCP browser steps plus Gemini retries. That would surface as the same network error. Now no single request runs longer than about 1 s.
   - Validation errors (404 unknown id, 400 not approved, 409 busy, 503 AI not configured) still return immediately: the job waits a 1 s fast-fail window (`AI_JOB_FAST_FAIL_MS`) and rethrows HTTP errors that happen in it.
   - Gemini failures come back on the job as `{ status, message }`, so the UI shows the real message, for example "The AI could not produce a valid result after several tries." Unknown errors map to that message and are never shown raw.
   - Jobs are scoped to the project (another project's job id gives 404) and expire 10 minutes after they finish.
   - Decision, logged: the job store is in memory, the same single-instance assumption as the existing in-flight lock. Several API instances would need Redis or a database table.
2. **The network error now says what is wrong:** "Can't reach the API at http://localhost:6002. Make sure the API is running, then try again." This replaces "Unable to reach the server. Check your connection".
3. **`pnpm dev` uses `--no-bail`,** so a web start failure (such as a busy port) no longer kills the API.
4. **Verified end to end** against the running API with real Gemini, for your exact case: `POST` returns `202` (job running) after 1.1 s, the job succeeded at 10.4 s with 4 scenarios, and an unknown requirement still gets an immediate `404 Requirement not found`.
5. **Tests:** the API e2e tests use a `settleJob` helper. The AI-failure test now expects the job to fail with `502` and the real message, instead of an opaque `500`. API suite: 172 of 172 pass.
- **Your action:** stop the old dev session (`Stop-Process -Id 22348,23168,19184`) before your next `pnpm dev`. I was not allowed to stop it.

### Task 2: QI loader (done)

- `components/qi-loader.tsx` (variants `fullscreen` and `inline`, optional `caption`, and `active` for a smooth fade-out). Styles are in `qi-loader-styles.ts`. All sizes, durations and opacities are tokens in `packages/shared/src/tokens/loader.ts`, and every colour comes from the theme (`brand.indigo`, `brand.teal`, `common.white`).
- Logo: `public/logo-mark.png`, the "Qi" mark only. I checked it: it has a real alpha channel and no white halo (0 light edge pixels), so no SVG trace was needed. `logo.png` is opaque with a grey background, which was the box behind the logo.
- Look: the mark is 80 px high with a 1 → 1.04 breathing scale. The glow is navy-to-teal and follows the letter shapes (a breathing double `drop-shadow`), with no circle or plate behind it. A glass sheen sweeps diagonally every 1.6 s, masked to the logo's alpha so only the letters shine. Below it are a thin 120 px gradient indeterminate bar and the caption. It fades in after 200 ms, so fast loads never flash. With `prefers-reduced-motion`, there is no sweep, scale or slide, only a gentle opacity pulse; I verified the sheen is hidden.
- Accessible: `role="status"` and `aria-live="polite"`. Without a caption it has a visually hidden "Loading" label; with a caption, the caption is the announcement.
- Used for:
  - Session restore: fullscreen; in `ProtectedRoute` it fades out over the revealed page.
  - Lazy routes: fullscreen at the top level, inline inside the layout.
  - Project switching: the dashboard load, "Loading project…".
  - Project list: "Loading projects…".
  - Every AI wait: "Generating scenarios…", "Generating test cases…", "Exploring the app and writing the script…", "Diagnosing the failure…".
  - Page-level loads: requirements, skills, skill, script and run details, and the versions panels.
- The fake timed stepper `GenerationProgress` (it advanced every 12 s whatever the real progress) and `PageLoader` were removed. Button spinners are unchanged.
- Refinement round: the first version had a round radial glow, which read as a circle behind the logo, and a faint sheen, and in dark mode the navy letters sank into the background. Version 2 uses the letter-shaped glow, a brighter and tighter sheen band and more spacing.
- Screenshots:
  - Light: `docs/screenshots/loader/loader-light.png`; sweep frames in `loader-light-sweep.png` (frame 2 shows the sheen on the letters).
  - Dark: `loader-dark.png` and `loader-dark-sweep.png` (frame 3).

### Task 3: full pipeline through the real app (in progress)

- Tooling deviation: this session has no Playwright MCP tools, so I drove the running app (web on 6001, API on 6002, real Gemini, your dev database) with a Playwright script that does the same thing: real clicks, screenshots at each stage, and console and network tracing.
- Seeded two demo projects through the API, both with a `dev` environment:
  - "QI E2E The Internet" (`https://the-internet.herokuapp.com`, test credentials stored encrypted on the environment), with requirements **form** "Sign in with valid credentials" and **negative** "Sign-in rejects an invalid password".
  - "QI E2E TodoMVC" (`https://demo.playwright.dev/todomvc`), with requirement **multistep** "Manage a todo list from add to clear completed".
- **Bug found, run 1:** generating test cases never finished. Network tracing showed `ERR_CONNECTION_REFUSED` on the job poll at 03:25:28, which means the API went down mid-generation.
  - Cause: two `nest start --watch` API processes were running at once: your old session's, and mine from the Task 1 diagnosis, which had survived its task being stopped. Each restarts its own server whenever the other rebuilds `dist`, and they fight over port 6002. This is also the most likely way the API died overnight.
  - Fixed: stopped my orphaned watcher (21332) and an orphaned test API from yesterday (13296). Only your session's watcher is left.
  - Product note: jobs live in API memory, so a restart loses running jobs. The UI then shows the real error ("Can't reach the API…" or "AI job not found… start the generation again") instead of hanging. Persisting jobs is an open item for multi-instance deployments.
- **Run 2 (03:31–03:40 IST), all three requirements, real Gemini:**
  - **negative** ("Sign-in rejects an invalid password"): end to end.
    - Scenarios generated (4, with the loader), one edited ("(reviewed)") and approved. Test cases generated (loader), one edited and approved.
    - Script generated in 72 s by real Playwright MCP exploration of the-internet.herokuapp.com (loader "Exploring the app and writing the script…").
    - The run **passed** in 52 s. The live preview streamed and the artifacts (screenshot, trace and video) were listed. The trace downloaded, and the video plays (0:16).
    - Screenshots: `docs/screenshots/pipeline/negative-1-scenarios.png` … `negative-5-run-finished.png`.
  - **multistep** (TodoMVC): end to end through script generation (90 s).
    - I then broke the script on purpose: a new version with an impossible title assertion, saved through the editor.
    - The run **failed** as intended. The live preview streamed the TodoMVC page (`multistep-4-run-live.png`), and the failure screenshot, final screenshot, trace and video were all produced.
    - "Heal with AI" showed the "Diagnosing the failure…" loader, and a **healing proposal with a root cause** appeared after 93 s (`multistep-6-healing.png`).
  - **form**: my driver tripped over leftover scenarios from run 1, which gave a strict-mode locator match, so this was not an app bug. It is being re-run with the fixed driver.
- **Gap found and fixed: steps were not live.** The Steps panel showed one entry per pytest test, only when it finished, but the brief asks for steps to pass or fail live.
  - The runner plugin now provides a `step` fixture: `with step("Open the sign-in page"):` emits a `step` event (passed or failed, with duration) the moment the block ends, and logs "Step: …" when it starts.
  - The `playwright-python-script` skill now documents the fixture and requires each test-case step to be wrapped in a `step` block. Its example uses it, and the `test-healing` skill keeps the blocks. Both examples still validate against their schemas.
  - The updated skills are saved as new versions in your dev database through the Skills API, so the running app uses them: playwright-python-script v2, test-healing v3. You can roll them back on the Skills page.
  - The API runner fixtures use `step`. The real-runner API test now asserts the live step sequence (Open, then Add, passed; See, failed; plus the test-level result), and that every step of the healed rerun passes. 13 of 13 pass.
- **Not a bug:** the browser console logs `401 /auth/refresh` once per fresh page load. That is the session-restore probe when there is no session, and the browser logs any non-2xx response.
- **Run 3, form ("Sign in with valid credentials"), with the fixed driver:**
  - Scenarios (6, loader shown), edit and approve, test cases (loader shown), edit and approve, then script generation (loader shown) all worked through the UI with real Gemini.
  - At 03:59 the 6002 API refused connections mid-exploration: your session's `nest --watch` restarted the server, the in-memory job was lost, and the UI waited on a dead job.
- **Isolating that:** I started a separate, non-watch API on port 6032 (same build, same dev database) and generated the script for the same requirement directly. It **succeeded in 48 s** (`test_sign_in_blank_password.py`) with no crash. So generation itself is stable.
  - The outages line up with the watcher restarting while I was rebuilding the shared package and editing files during the drive. The watcher only watches `apps/api/src`, but `tsc --watch` also tracks the shared package's built `.d.ts` files.
  - I could not confirm the exact trigger without your old session's console. Keeping jobs across restarts (database-backed jobs) would make this impossible to hit, and is the top open item.
- Mocked CI e2e: the seeder now polls AI jobs (`runJob`) instead of expecting arrays. The specs are being re-run cleanly, after an earlier run collided with my API tests resetting the shared test database.

### Follow-up fixes (04:30–05:00 IST)

- **Script with no checks (Cricbuzz "Quick Access").** The exploration log showed three causes:
  1. cricbuzz.com answered the test browser with **HTTP 403 Access Denied** (bot protection), so the AI never saw the real page.
  2. **Our navigation guard was too strict.** cricbuzz.com redirects to www.cricbuzz.com, which was blocked as "outside the environment".
  3. **No quality gate,** so a script with zero assertions was saved.
  - Fixes:
    - The planner and Playwright MCP `--allowed-origins` now allow the environment host and its `www`/apex twin (`environmentOrigins`).
    - If every page the browser reached was an HTTP error (`blockedStatus`), generation and healing fail with a real message: "https://cricbuzz.com answered HTTP 403 to the test browser… the site may block automated browsers". No empty script is saved.
    - Generated and healed code must contain at least one `expect(...)` assertion and use `with step(...)` blocks, as well as having no sleeps. Gemini retries with that feedback before the job fails.
  - Unit tests cover the helpers.
- **"Can't reach the API at http://localhost:6002".** Same root cause as Task 1: your old dev session's API watcher (started 23:02) restarted its server at about 04:27 IST, and on this loaded machine the new server took several minutes to open the port.
  - Every API source edit or shared rebuild triggers that restart.
  - Fix on your side: stop the old session, then run one `pnpm dev`.
- **Loader regression caught by the CI suite.** After session restore, the fullscreen "Restoring your session…" overlay never faded out and covered the page. MUI `Fade` around a CSS-animated element did not finish its exit.
  - Replaced it with an explicit fade-out: a keyframe, pointer events off, and unmount after `LOADER_FADE_DURATION_MS`. New component test: it fades out and unmounts when `active` turns false.
- **`.playwright-mcp/` files.** These are Playwright MCP page snapshots and console logs, written to the API's working folder on every exploration.
  - Standard: don't store them. They are disposable debug output that can contain page data, and the useful parts are already saved in each script version's exploration log.
  - MCP now writes them to the OS temp folder (`--output-dir <tmp>/quality-intelligence-mcp`). `.playwright-mcp/` is gitignored, and the existing 28 files were deleted.
- The e2e seeder polls AI jobs (`runJob`).
