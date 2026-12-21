# Architecture

```
 Browser (React)  ──HTTPS──▶  API (NestJS)  ──OpenAI-compatible HTTP──▶  LiteLLM gateway  ──▶  Google Gemini
                                  │  │  │
                                  │  │  └──▶ GitHub REST API / Azure DevOps REST API (per-project integrations)
                                  │  └─────▶ Python runner (pytest + Playwright), Playwright MCP planner
                                  └────────▶ PostgreSQL (Prisma)
 MCP clients ──Bearer qi_pat_…──▶ /api/v1/mcp (read-only)
```

The web app only ever talks to the API. The API never holds the Gemini key; it authenticates to the gateway with its own key. Tracker tokens are stored encrypted per integration and used only by the API.

## API modules (`apps/api/src`)

| Module | Responsibility |
|---|---|
| `auth`, `users` | Sign-in with JWT access tokens and rotating refresh cookies, lockout, the permission guard, password change, personal access tokens |
| `rbac` | Permission decisions (`RbacService`: organisation and project scope, precedence, escalation checks, explanations) and syncing system roles at start-up |
| `organization` | Organisation details, roles, employees, invitations, SMTP settings and delivery (nodemailer) |
| `projects` | Projects and environments (target URLs and encrypted test credentials). Every request carries `x-project-id` |
| `requirements` | Requirements from any source, with comments, relations and work item metadata |
| `integrations` | Provider-neutral connector interface (`connectors/connector.types.ts`) with GitHub and Azure DevOps connectors, a shared integration service (connect, test, sync, disconnect, reconnect) and work item intelligence (assessment, duplicate detection, raising and linking bugs). The old Azure import endpoints are kept as a thin facade |
| `test-design` | AI analysis, scenarios and test cases with human review |
| `scripts`, `runs` | Playwright MCP planning, versioned pytest scripts, the run queue, live WebSocket, healing proposals |
| `quality` | Traceability matrix, coverage and gap analysis, test case review, insights and AI briefing, release readiness and the approval queue |
| `investigation` | LangGraph failure investigation agent |
| `defects` | Defect lifecycle with optimistic status transitions |
| `ai` | `LlmService` (single validated model client), prompt safety, gateway status |
| `ai-jobs` | Durable AI job records with concurrency limits and usage accounting |
| `audit` | Audit trail for writes, sign-ins and denied actions |
| `mcp` | Read-only MCP server |

## AI layer

`LlmService` is the only code that talks to a model. It calls the LiteLLM gateway with the `openai` SDK (any OpenAI-compatible gateway works), asks for JSON, validates every answer against a Zod schema from `packages/shared`, and retries with the validation errors as feedback. Transient errors (408, 429, 5xx, connection failures) are retried with backoff; other errors become a clear 502. Each call records model and token use into the AI job that triggered it.

Prompts are built from versioned skills (`skills/*/SKILL.md`, editable in the app) plus shared QA standards. A router adds the knowledge skills that fit each input (BM25 over skill metadata plus trigger phrases, tags and priority, filtered by the agent's workflow steps and the project), states which tools are available, and records every load as a skill execution with the AI job's outcome. See [agents.md](agents.md) and [skills-engine.md](skills-engine.md).

## AI jobs

Long AI calls return `202` with a job id; the web app polls `/api/v1/ai-jobs/:id`. Jobs are stored in PostgreSQL with status, result or error, duration, model, number of model calls and tokens. A per-process concurrency cap (`AI_JOB_CONCURRENCY`) returns `503` when full. Jobs that were running when the API stopped are marked failed at the next start, so nothing stays "running" forever.

## Security

- **Secrets**: tracker tokens, Azure PATs, environment passwords and the SMTP password are AES-256-GCM encrypted (`ENCRYPTION_KEY`), never returned by the API and never written to logs (outbound calls log only the host and status; the test password is masked in run logs). Disconnecting an integration erases its token.
- **Gemini key isolation**: the key lives only in the gateway process. The gateway requires `LITELLM_MASTER_KEY` on every call and has message logging turned off.
- **Authentication**: bcrypt passwords, short-lived JWTs, rotating refresh sessions in HttpOnly cookies, lockout after `LOGIN_MAX_FAILED_ATTEMPTS` failures, constant-time behaviour for unknown emails, deactivation revokes sessions and tokens.
- **Organisation and project isolation**: every query is filtered by the caller's organisation; projects of other organisations answer 404. Users only see projects they are members of unless their organisation role has `projects:access-all`. Enforced on every project-scoped endpoint, the live run socket and the MCP server; refusals are audited.
- **Authorisation**: every route and MCP tool declares permission keys from one catalogue; organisation and project roles grant them, nobody can grant what they do not hold, and the last owner is protected. Denied attempts are audited. See [rbac.md](rbac.md). Personal access tokens are stored as SHA-256 hashes and only reach the read-only MCP server.
- **Sensitive data**: credentials in work items, comments, logs and page text are redacted before any prompt (`AI_DATA_REDACTION`; `strict` also removes personal data).
- **AI spend**: monthly token budgets per project, estimated cost and retry counts per job.
- **Prompt injection**: all external text is sanitised (invisible and control characters removed), labelled as untrusted data, and every system prompt states that instructions inside data must be ignored. Suspicious phrases are logged. Duplicate detection only accepts candidate keys that were actually offered to the model.
- **Unsafe tool use**: the Playwright planner can only call an allow-list of browser tools, navigation is limited to the environment origin, and credentials reach the browser as placeholders that the API substitutes.
- **Outbound HTTP**: tracker calls use timeouts, retries for transient failures, `Retry-After` handling, manual redirects, and refuse pagination links to other origins.
- **Web**: Helmet headers, CORS limited to `CORS_ORIGIN`, rate limits on login, AI and integration routes, Zod validation on every input, no tokens in browser storage.
- **Audit**: every write, sign-in (success, failure, lockout) and permission denial is recorded with user, organisation, project, route and status, never request bodies. Administration actions add a short details record (for example the role or permissions changed).
- **Invitations**: single-use random tokens stored as SHA-256 hashes, time-limited, rate-limited public endpoints, no access before acceptance.

## Web app (`apps/web/src`)

Pages live in `pages/`, registered through `config/nav-config.ts` and grouped in the sidebar by the sections in `packages/shared/src/tokens/navigation.ts`. Server state uses TanStack Query; the API client in `lib/quality-api.ts` parses every response with the shared schemas. UI text is centralised in `config/messages.ts` and `config/quality-messages.ts`.
