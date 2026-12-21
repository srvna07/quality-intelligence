# Quality Intelligence

An AI quality intelligence platform for QA teams. It pulls requirements from GitHub and Azure DevOps (or takes them by hand), turns them into reviewed test scenarios, test cases and Playwright Python scripts, runs them with a live browser preview, investigates failures, drafts defects and raises approved bugs back in the tracker the requirement came from.

AI runs on Google Gemini through a LiteLLM gateway. A Gemini API key is all you need; no OpenAI account is required.

## What it does

| Area | Capability |
|---|---|
| Requirements | Manual entry, GitHub issues, Azure DevOps Epics, Features, User Stories, PBIs, Tasks and Bugs, with descriptions, acceptance criteria, comments, labels, priority, state and relations. |
| Test design | AI requirement analysis, scenarios and test cases, each validated against a shared schema and reviewed by a human before the next step. |
| Quality analysis | Traceability matrix, AI acceptance criteria coverage and gap analysis (gaps become draft scenarios), test case quality review, work item risk assessment. |
| Automation | Playwright MCP explores the target environment and writes a pytest script; runs stream a live screencast and logs. |
| Failures | A LangGraph agent gathers evidence, classifies the failure, separates flaky runs from real defects, proposes a script fix or drafts a defect. |
| Defects | Approval workflow, AI duplicate detection against the tracker and local defects, one-click bug creation in GitHub or Azure DevOps with steps, expected and actual results, severity, priority and a link to the source requirement. |
| Insights | Quality score (coverage, pass rate, stability, review health), flaky, failing and stale scripts, and an AI briefing. |
| Release readiness | Deterministic go or no-go gates, a ready, at risk or blocked verdict, and a risk-ranked regression list. |
| Approvals | One queue for everything AI agents produced that waits for a person. |
| Skills Engine | 69 testing knowledge skills across 12 domains (requirements, test design, functional, API, UI automation, performance, security, accessibility, mobile, data, AI testing, defects and release). Every AI step picks the skills that fit its input, sees which tools are available, and records what it used. Versioned, reviewed, scored and searchable; custom and project skills; import and export. See [docs/skills-engine.md](docs/skills-engine.md). |
| Platform | Organisations, custom roles and a permission catalogue, employee directory, email invitations over SMTP, project membership and isolation, login lockout, audit trail, AI job history with tokens, cost and retries, monthly AI budgets, secret redaction before AI calls, personal access tokens and a read-only MCP server. |

## How it fits together

| Package | What it is |
|---|---|
| `apps/api` | NestJS 10 + Prisma 5 (PostgreSQL). Auth, projects, requirements, integrations, AI pipeline, quality analysis, defects, the run queue, live WebSocket and the MCP server. |
| `apps/web` | React 19 + Vite + MUI 6, Redux Toolkit, TanStack Query, React Hook Form. |
| `apps/llm-gateway` | LiteLLM proxy. Holds the Gemini key and exposes an OpenAI-compatible endpoint to the API only. |
| `apps/runner` | Python worker (pytest + Playwright). The API starts one isolated process per run. |
| `apps/e2e` | Playwright browser journeys with axe-core accessibility checks. |
| `packages/shared` | Zod schemas, tokens (routes, messages, permission catalogue and system roles) and the theme used by the API and web app. |
| `skills/` | The skills library: 12 workflow skills, 69 knowledge skills and the shared QA standards, seeded into the database. Edit them in the app; every edit is a new version. |

The [enterprise gap assessment and roadmap](docs/enterprise-roadmap.md) lists what is done and what comes next. More detail is in [docs/](docs/README.md): architecture, configuration, the AI gateway, integrations, AI agents, the API, the MCP server, database, testing, deployment and troubleshooting.

## Requirements

- Node.js 24 and pnpm 9 (`corepack enable`)
- Python 3.11 or newer (runner and gateway)
- Docker (PostgreSQL and, optionally, the gateway)
- A Google Gemini API key from https://aistudio.google.com/app/apikey

## Quick start

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
cp apps/llm-gateway/.env.example apps/llm-gateway/.env
```

1. In `apps/llm-gateway/.env`, set `GEMINI_API_KEY` and a random `LITELLM_MASTER_KEY` that starts with `sk-`.
2. In `apps/api/.env`, set the database values, `JWT_SECRET`, `ENCRYPTION_KEY`, and `LLM_API_KEY` to the same value as `LITELLM_MASTER_KEY`. See [docs/configuration.md](docs/configuration.md) for every setting.
3. Install the browser runner (see below), then:

```bash
pnpm db:up                                              # PostgreSQL and the LiteLLM gateway in Docker
pnpm --filter @quality-intelligence/api db:migrate      # apply migrations
pnpm --filter @quality-intelligence/api db:seed         # admin user + skills
pnpm dev                                                # API on 6002, web app on 6001
```

Without Docker for the gateway, run `pnpm llm:install` once and `pnpm llm:start` in its own terminal.

Sign in with the seed user, choose or create a project and environment, add your team to it (Manage members), then connect GitHub or Azure DevOps on the Integrations page.

### Browsers and the Python runner

```bash
cd apps/runner
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt      # Windows
# .venv/bin/python -m pip install -r requirements.txt        # macOS and Linux
PLAYWRIGHT_BROWSERS_PATH=../../.playwright-browsers .venv/Scripts/python -m playwright install chromium
```

The Playwright MCP planner uses the same Chromium folder.

### Docker

```bash
pnpm app:up      # postgres + gateway + api (with the Python worker and Chromium) + web on nginx
pnpm app:down
```

Set `RUN_SEED=true` for the first start to seed the database inside the container.

## Organisations, roles and permissions

Each user belongs to one organisation and gets an organisation role (Owner, Administrator, Member or a custom role) plus a project role in each project they join (Project Administrator, Project Manager, QA Lead, QA Engineer, Developer, Viewer or a custom role). Every API route checks named permissions from one catalogue, so custom roles work everywhere without code changes. People join by email invitation sent through your own SMTP account (Gmail works with an App Password). Everything is managed under **Administration**. See [docs/rbac.md](docs/rbac.md).

## Test

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test          # API unit + e2e (uses TEST_DATABASE_URL), web component tests
pnpm test:e2e      # Playwright browser journeys
pnpm --filter @quality-intelligence/api test:smoke   # real Gemini call through the gateway
```

The automated tests never call Gemini, GitHub or Azure DevOps: the model is replaced at the gateway boundary with recorded fixtures, and the trackers with in-process fakes of their REST APIs. See [docs/testing.md](docs/testing.md).

## Security

- Tracker tokens, Azure PATs and environment passwords are AES-256-GCM encrypted at rest and never returned by the API, logged or stored in the browser.
- The Gemini key lives only in the gateway. The API authenticates to the gateway with a separate key; the web app talks to neither.
- Untrusted text (work items, comments, page content, logs) is sanitised and fenced as data in every prompt, injection attempts are logged, and the browser planner can only call an allow-list of tools on the selected environment's origin.
- Login lockout after repeated failures, rate limits on login and AI routes, permission checks on every route, and an audit trail of changes, sign-ins and denied actions.

See [docs/architecture.md](docs/architecture.md#security) for the full list.
