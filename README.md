# Quality Intelligence

An AI QA agent that turns Azure DevOps or manual user stories into test scenarios, test cases and Playwright Python scripts, then runs them with a live browser preview and proposes fixes when they fail.

## How it fits together

| Package | What it is |
|---|---|
| `apps/api` | NestJS 10 + Prisma 5 (PostgreSQL). Auth, projects, requirements, skills, the Gemini pipeline, Playwright MCP planner, script versions, the run queue and the live WebSocket. |
| `apps/web` | React 19 + Vite + MUI 6, Redux Toolkit, TanStack Query, React Hook Form. |
| `apps/runner` | Python worker (pytest + Playwright). The API starts one isolated process per run. |
| `packages/shared` | Zod schemas, tokens (routes, messages, roles) and the MUI theme used by both apps. |
| `skills/` | The SKILL.md files seeded into the database. Edit them in the app afterwards; every edit is a new version. |

The pipeline: requirement → analysis → scenarios → test cases (each step uses its active skill plus `qa-standards` as the system prompt and is validated by a shared Zod schema) → approved test case → Playwright MCP explores the selected environment → pytest script → run with live screencast → on failure, trace + re-exploration → fix proposal shown as a diff for approval.

## Requirements

- Node.js 24 and pnpm 9 (`corepack enable`)
- Python 3.11 or newer
- Docker Desktop (for PostgreSQL)

## Setup

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Fill in `apps/api/.env`. Every value is validated at startup and the API refuses to start with a clear list of what is wrong.

| Setting | Notes |
|---|---|
| `POSTGRES_*`, `DATABASE_URL`, `TEST_DATABASE_URL` | Local database and a separate `_test` database for the automated tests. |
| `JWT_SECRET` | At least 32 characters. |
| `ENCRYPTION_KEY` | 32 random bytes, base64: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Encrypts environment passwords and Azure PATs. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Server side only; never sent to the browser. AI steps return 503 until the key is set. |
| `PLAYWRIGHT_BROWSERS_PATH`, `RUNNER_DIR`, `RUNNER_PYTHON`, `RUN_ARTIFACTS_DIR` | Browser and runner locations (inside the repo by default). |
| `RUNNER_MAX_CONCURRENCY`, `RUN_TIMEOUT_SECONDS`, `RATE_LIMIT_MAX_REQUESTS`, `LOG_FORMAT` | Tuning. Use `LOG_FORMAT=json` in hosted environments. |
| `SEED_USER_*`, `SKILLS_DIR` | The first admin account and the skills folder. |

`apps/web/.env` needs `VITE_API_URL` (the API address) and `WEB_PORT` (must match `CORS_ORIGIN`).

### Browsers and the Python runner

```bash
cd apps/runner
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt      # Windows
# .venv/bin/python -m pip install -r requirements.txt        # macOS and Linux
PLAYWRIGHT_BROWSERS_PATH=../../.playwright-browsers .venv/Scripts/python -m playwright install chromium
```

The Playwright MCP planner uses the same Chromium folder.

### Database and seed

```bash
pnpm db:up                                              # PostgreSQL in Docker
pnpm --filter @quality-intelligence/api db:migrate      # apply migrations
pnpm --filter @quality-intelligence/api db:seed         # admin user + skills from /skills
```

The seed only creates what is missing, so it never overwrites edited skills.

## Run

```bash
pnpm dev
```

This builds the shared package, starts PostgreSQL, then runs the API (`PORT`, default 6002) and the web app (`WEB_PORT`, default 6001). Sign in with the seed user, then choose or create a project and environment.

- Swagger: set `SWAGGER_ENABLED=true` and open `http://localhost:6002/api/docs`.
- Health: `GET /health` (liveness) and `GET /health/ready` (database, runner, browsers).

### Docker

```bash
pnpm app:up      # postgres + api (with the Python worker and Chromium inside) + web on nginx
pnpm app:down
```

Set `RUN_SEED=true` for the first start to seed the database inside the container.

## Roles

| Action | Admin | QA lead | Tester |
|---|---|---|---|
| Delete projects and environments, read the audit log | ✓ | | |
| Manage projects, environments and the Azure connection | ✓ | ✓ | |
| Edit, activate, deactivate and roll back skills | ✓ | ✓ | |
| Approve or reject scenarios, test cases and healing fixes | ✓ | ✓ | |
| Read everything, write requirements, generate, edit and run | ✓ | ✓ | ✓ |

## Test

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test          # API unit + e2e (uses TEST_DATABASE_URL), web component tests
pnpm test:e2e      # Playwright browser journeys
```

The API e2e suite empties `TEST_DATABASE_URL` before each file and refuses to run if that database name does not end in `_test`. Gemini and Azure DevOps are replaced with recorded fixtures (`apps/api/test/fixtures`); the Python runner really executes against a small local page.

`pnpm test:e2e` starts the web app on port 6021 and a fixture-backed API on port 6022 (`apps/api/test/e2e-server.ts`, same `_test` database guard), then runs every journey in `apps/e2e/tests` with axe-core WCAG 2.1 AA checks. Screenshots and traces go to `apps/e2e/test-results/` (ignored); open the HTML report with `pnpm --filter @quality-intelligence/e2e exec playwright show-report`. Stop any dev server using those ports first.

## Security notes

- Environment passwords and Azure PATs are AES-256-GCM encrypted and never returned by the API.
- Gemini never sees credentials: the planner types `{{TEST_USERNAME}}` and `{{TEST_PASSWORD}}` and the API substitutes them only when driving the browser. Browser navigation is limited to the selected environment origin.
- Runner and MCP child processes get a minimal environment without API secrets, and the test password is redacted from run logs.
- Every successful create, edit and delete is written to the audit log (routes and ids only, never request bodies).
