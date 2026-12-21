# Enterprise gap assessment and roadmap

Reviewed on 21 December 2026 against what an enterprise customer evaluating an AI quality engineering platform would expect. Each gap is judged against the code as it is, not against a feature list. "Done" means implemented, wired into the product, covered by automated tests and passing.

## Where the product stands

The platform already covers the core loop well: requirements from GitHub, Azure DevOps or by hand; AI analysis, scenarios and test cases with human review; Playwright script generation and live runs; a LangGraph failure investigator; defects raised back to the source tracker; traceability, coverage and quality insights; an audit trail, roles and a read-only MCP server. AI runs on Gemini through a LiteLLM gateway with schema-validated output and prompt-injection controls.

What held it back from enterprise use was not missing AI. It was isolation, governance, delivery and decision support.

## P0: critical (security, correctness, reliability)

| Gap | Before | Status | What was done | Acceptance criteria (all verified by tests) |
|---|---|---|---|---|
| Project isolation | Any signed-in user could read and change any project by sending its id in a header | **Done** | `project_members` table; admins see all projects, everyone else only projects they belong to. Enforced in the project context guard (every project-scoped endpoint), project endpoints, the live run socket and every MCP tool. Creators become members. Leads and admins manage members. Migration backfills existing users so nobody loses access on upgrade | A non-member gets 403 on project data and 404 on the project itself, and the refusal is audited; testers cannot add members; leads cannot manage projects they are not in; MCP tokens see only their user's projects |
| Sensitive data sent to the model | Untrusted text was sanitised for hidden characters but credentials in work items, comments or logs went to the LLM verbatim | **Done** | `AI_DATA_REDACTION` (default `secrets`): private keys, GitHub, AWS, Google, `sk-` and Slack tokens, JWTs, bearer tokens, passwords in URLs and `password=`-style values are replaced before every prompt; `strict` also removes emails, Luhn-valid card numbers and phone numbers. Credential placeholders survive. Counts are logged, values never | Secrets never reach the model; test data such as sample emails stays in `secrets` mode; strict mode redacts personal data |
| No CI or quality gates | No pipeline in the repository | **Done** | `.github/workflows/ci.yml`: lint, typecheck, format, web tests and build; API tests against PostgreSQL with Chromium installed; production dependency audit failing on high or critical; container image builds. CodeQL for TypeScript and Python. Dependabot for npm, pip, Actions and Docker | YAML validated; every job's commands pass locally except the Chromium and Docker steps, which this environment cannot run |
| Vulnerable dependencies | 2 high advisories in production dependencies (React Router 6 ReDoS, Zod 3 memory exhaustion) | **Done** | React Router 7 and Zod 4, with `@hookform/resolvers` 5 | `pnpm audit --prod --audit-level high` passes; full test suites green |
| Run queue race | Stopping a run while its process was starting could fail or report it as still queued; starting runs did not count towards the concurrency limit | **Done** | The runner tracks starting runs; stop waits for the process, then stops it; concurrency counts starting runs | The "stops a queued run" test has passed in every run since the fix |
| Moderate advisories | `@nestjs/core` 10 and `file-type` (via NestJS 10) | Open, P1 | Upgrade to NestJS 11 | Audit shows no moderate advisories |

## P1: essential enterprise AI capabilities

| Gap | Before | Status | What was done or is needed | Acceptance criteria |
|---|---|---|---|---|
| AI usage limits and cost | Token counts per job only; no limits or cost | **Done** | Monthly token budget per project (`AI_PROJECT_MONTHLY_TOKEN_LIMIT` default, per-project override set on the AI Activity page by leads and admins). New AI work is refused with 429 once used up. Estimated cost per job and per project from configured prices; retry counts per job | Budget enforced and reset monthly; tester cannot change it; cost and retries visible per job and in totals |
| Release decision support | Quality score and lists, no go or no-go | **Done** | Release Readiness page, API and MCP tool: deterministic gates (critical coverage, failing automation, open critical defects, pass rate, coverage, flaky tests, pending reviews), a ready, at risk or blocked verdict, and a risk-ranked regression list combining priority, failing tests, open defects, coverage, automation and AI risk assessment | Verdict follows the gates; riskiest requirement ranks first with reasons; usable from CI via MCP |
| Human-in-the-loop visibility | Drafts and fixes scattered across pages | **Done** | Approvals centre: one queue of draft scenarios, draft test cases, proposed script fixes and draft defects, with counts and links to where each is reviewed. Approving still goes through each item's own endpoint and audit trail | Counts match the data; links open the right filtered page |
| Skills Engine | 13 fixed skills, one per step, no selection | **Done** | 69 knowledge skills across 12 testing domains; router picks skills per input and per agent for every AI step; tool capability registry with real availability checks; review workflow, project skills, import and export, content scanning; quality scoring and routing evaluation; execution tracking; Skills dashboard, catalogue, detail and routing preview; MCP `list_skills` and `recommend_skills`. See [skills-engine.md](skills-engine.md) | Every shipped skill scores 80+ and is selected by its own routing samples; non-admin and imported changes wait for review; executions recorded with outcomes |
| Agent permission boundaries | Implicit in code | Partly done | Already true: agents only read external systems; every write (bug creation, fix, scenario) is a draft or needs `review.approve`; the browser planner has a tool allow-list and origin lock; MCP is read-only. Next: show each agent's tools and permissions on an Agents page from a single registry | Registry is the source for both enforcement and the UI |
| Durable job queue | In-process; jobs survive restarts as records but running work is lost | Planned | BullMQ on Redis (or `pg-boss` to avoid new infrastructure) with retries and a dead-letter view | Jobs resume or fail visibly after a restart; several API replicas share one queue |
| Notifications | None | Planned | Email and Slack or Teams webhooks for approvals waiting, readiness changes and failed runs, per user preferences | A lead is told when a draft defect waits for them |
| Encryption key rotation | One key; changing it breaks stored secrets | Planned | Versioned keys (`ENCRYPTION_KEY_PREVIOUS`) and a re-encrypt command | Rotation without reconnecting integrations |
| NestJS 11 | NestJS 10 with moderate advisories | Planned | Upgrade | Moderate advisories cleared |

## P2: advanced intelligence and operations

| Capability | Why it matters | Approach |
|---|---|---|
| Failure clustering and defect patterns | Ten failing runs are often one cause | Group investigations by category, normalised error signature and page; show clusters with counts |
| Semantic search over history | Duplicate detection and test reuse weaken as backlogs grow | pgvector in the existing PostgreSQL with Gemini embeddings through the gateway; no separate vector database |
| Test case deduplication and optimisation | Large suites accumulate near-duplicates | Embedding similarity plus an AI merge proposal for review |
| Impact-based regression | Run only what a change affects | Map PR changed files to scripts via trace data and requirement links; extend the readiness regression list |
| Metrics and tracing | Operators need dashboards and alerts | OpenTelemetry traces and Prometheus metrics (requests, job durations, tokens, cost, failures); alert rules in the deployment docs |
| Prompt and skill output evaluation | Skill edits can silently lower output quality; routing and structure are already evaluated, model output is not | Golden datasets per skill run in CI against the gateway; score schema validity, groundedness and reviewer acceptance, with and without each knowledge skill |
| Semantic skill retrieval | Lexical routing misses requirements worded differently from a skill's keywords | Embed skill metadata with pgvector and blend it with the BM25 score in `routeSkills` |
| Data retention | Logs and AI results grow forever | Configurable retention per data type with a nightly cleanup and an audit entry |

## P3: SaaS and ecosystem

| Capability | Notes |
|---|---|
| Organisations and workspaces | Add an `organization_id` above projects, with organisation-level AI settings, SSO (OIDC and SAML) and SCIM provisioning |
| Custom roles | Replace fixed roles with permission sets per organisation |
| Usage reporting and plans | Build on the per-project token and cost data now recorded; billing only when the commercial model needs it |
| More trackers and CI integrations | Jira, GitLab, Jenkins and GitHub Actions status checks, each through the existing connector interface |
| Write tools for MCP | Only behind the same approval rules as the UI |

## Compliance readiness (not certification)

The platform is not SOC 2 or ISO 27001 certified. Controls that support an audit and now exist in code: role and project-level access control, audit trail of changes, sign-ins and denials, encryption of stored credentials, secrets redaction before AI calls, dependency scanning and static analysis in CI, migration-managed schema changes. Still needed for an audit: documented policies, backups with tested restores, data retention, access reviews, incident response, vendor assessment of the model provider and penetration testing.
