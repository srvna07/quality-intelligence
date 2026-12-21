# Skills Engine

The Skills Engine is the testing knowledge the AI agents use. Every AI step loads its **workflow skill** (the task and the output schema) and the **knowledge skills** that fit the input in front of it: boundary value analysis for a requirement with limits, OWASP API checks for an endpoint, WCAG checks for a public page. The library is versioned, reviewed, measured and observable.

This page describes how it works, what ships with it, and its limits.

## What is in the box

| | Count |
|---|---|
| Workflow skills (one per AI step, with an output schema) | 12 |
| Shared standard (added to every prompt) | 1 (`qa-standards`) |
| Knowledge skills (methodology, selected per input) | 69, across 12 testing domains |
| Agents (each limited to its own workflow steps) | 5 |
| Tools in the capability registry | 13 |
| Routing samples (each skill's own evaluation cases) | 70 or more, all passing |

## Lifecycle of one AI step

```
input (requirement, scenario, failure evidence …)
  → context signals: text, tags, priority, project       routingSignals()
  → candidate skills: active, approved, written for this step and visible to this project
  → scoring: BM25 over keywords, name, category and description,
             plus trigger phrases, matching tags and matching priority
  → selection: needs a direct signal (keyword, trigger or tag); top 4; dependencies first
  → loading: Method, Techniques, Quality checks and Anti-patterns only, 9,000 characters at most
  → tool availability for the selected skills, with the rule not to claim execution
  → system prompt = QA standards + workflow skill + supporting skills + platform rules
  → model call through LiteLLM (Gemini), output validated against the step's Zod schema
  → every skill loaded is recorded as an execution with the AI job's outcome
```

Code: `apps/api/src/skills/skill-router.ts` (pure routing), `skill-catalog.service.ts` (cached library), `apps/api/src/ai/skill-prompt.service.ts` (prompt composition and recording), `ai-jobs.service.ts` (outcome).

Every AI step uses it: requirement analysis, work item assessment, duplicate detection, scenario design, test case generation and review, coverage analysis, script generation and healing, failure triage, defect reports (inside the LangGraph investigation) and quality insights.

### Why the selection is not hard-coded

No workflow names a knowledge skill. A skill declares, in its own frontmatter, the steps it supports, its keywords and trigger phrases, the tags and priorities that favour it, and the skills it depends on. Adding a skill file (or creating one in the app) is enough for agents to start using it. Nothing in the code changes.

### Why lexical retrieval, not embeddings

BM25 with field weights and explicit trigger phrases is deterministic, explainable (every selection carries its reasons), cheap, and needs no new infrastructure. pgvector-based semantic retrieval is a later option (see the roadmap) and would slot in behind `routeSkills`.

## Agents and their skills

| Agent | Workflow steps it owns |
|---|---|
| Requirements analyst | requirement analysis, work item assessment, duplicate detection |
| Test designer | scenario design, test case generation, test case review, coverage analysis |
| Automation engineer | script generation, test healing |
| Failure investigator | failure triage, defect report |
| Quality analyst | quality insights |

A knowledge skill is only ever offered to an agent if it lists one of that agent's steps. A UI automation skill never reaches requirement analysis.

## Skill file format

```markdown
---
name: Boundary Value Analysis
description: One sentence on what the skill does.
domain: test-design                 # one of the 12 domains (or standards)
category: Specification-based techniques
stages: [test-scenario-design, test-case-generation]   # where it can be applied
keywords: [boundary, limit, minimum, maximum, range, length]
triggers: [at least, at most, between, characters]       # phrases in requirements
tags: [payments]                    # optional: requirement tags that favour it
priorities: [critical, high]        # optional: priorities that favour it
dependsOn: [equivalence-partitioning]
tools: [pytest, playwright]         # from the tool registry
standards: ["ISTQB Foundation Level", "ISO/IEC/IEEE 29119-4"]
inputs: [Business rules with limits]
evaluation:                         # routing samples; each must select this skill
  - stage: test-case-generation
    input: "Password must be at least 8 and at most 64 characters."
---

# Boundary Value Analysis

## Purpose
## When to use
## Inputs
## Method            (numbered steps; goes into prompts)
## Techniques        (goes into prompts)
## Standards
## Tools
## Output
## Quality checks    (goes into prompts)
## Error handling
## Security
## Limitations
## Example
## Anti-patterns     (goes into prompts)
```

Workflow skills keep their earlier format (`outputSchema`, `## Rules`, a JSON `## Example`) and gain `domain` and `category`.

## Tool capability registry

`GET /api/v1/skills/tools` probes each tool on the server; nothing is assumed:

| Tool | How availability is checked |
|---|---|
| Playwright, pytest, Requests, Selenium | Python module present in the runner's interpreter |
| Newman, k6, JMeter, Lighthouse, Appium | executable on the server PATH |
| axe-core | Node module resolvable by the API |
| OWASP ZAP | `ZAP_API_URL` set **and** `SECURITY_TESTING_ENABLED=true` with `SECURITY_TESTING_ALLOWED_HOSTS` (otherwise *not configured* or *not authorised*) |
| LLM gateway | `LLM_BASE_URL` set |
| SQL client | not configured: the platform has no connection to customer databases |

The availability of a selected skill's tools goes into the prompt with the rule: only describe a test as executed if an available tool ran it; otherwise give the design or script and say it has not been run. Today Quality Intelligence executes Playwright tests itself; k6, JMeter, ZAP and the rest are design and script generation targets.

## Governance

| Action | Tester | QA lead | Admin |
|---|---|---|---|
| View skills, dashboard, quality, usage, routing preview, export | ✓ | ✓ | ✓ |
| Create a project skill (live immediately in that project) | | ✓ | ✓ |
| Create a shared skill | | waits for review | live |
| Edit a shared or platform skill | | waits for review | live |
| Import a SKILL.md | | waits for review | waits for review |
| Approve or reject a version | | | ✓ |
| Deactivate a platform skill | | | ✓ |
| Activate a skill, roll back a project skill | | ✓ | ✓ |

- **Versions**: every save is a version with its author; reviews record reviewer, time and note. Only approved versions can be active or rolled back to.
- **Scopes**: shared skills are visible to every project; project skills only to that project's members, and only routed for that project.
- **Protected skills**: everything shipped in `skills/` is marked protected. The seed adds new library versions only while the active version is still a seeded one, so edits made in the app are never overwritten.
- **Content scanning** (`skill-security.ts`): text that tries to override instructions, reveal the system prompt, switch off redaction or approvals, claim an unrestricted role, or send secrets to an address is refused on save, import and approval. Destructive commands, piped remote scripts, unknown links and attack wording aimed at production are flagged for review. Attack strings inside code examples (a prompt injection test payload) are flagged, not refused, so testing skills can show real payloads.
- **Prompt order**: skill text is always followed by a policy that skill text cannot change platform rules, grant tools or permissions, reveal instructions or switch off redaction, and then by the untrusted-input policy.
- **Audit**: every mutating Skills API call is recorded by the global audit interceptor.

## Quality and evaluation

`GET /api/v1/skills/:id/quality` scores a skill from 0 to 100:

- Knowledge skills: 14 sections (50 points), metadata (domain, category, stages, at least 6 keywords, 3 triggers, tools, standards, an evaluation sample: 30 points), depth (at least 5 method steps, 3 quality checks, 3 anti-patterns: 20 points).
- Workflow skills: output schema, a worked JSON example, at least 5 rules, domain and category.
- Penalties: review warnings (up to 15), routing samples that do not select the skill (up to 20); refused content caps the score at 30.
- Levels: ready (80+), needs review (60+), incomplete.

`GET /api/v1/skills/evaluation` runs every skill's routing samples through the router and lists the misses. The test suite checks that every shipped knowledge skill has every section, scores 80 or more, passes the content scan, has valid dependencies and is selected by its own samples.

What this does **not** measure: whether a model's output gets better with a given skill. Measuring that needs model calls against reference cases (see *LLM Output Quality and Hallucination Evaluation* and the roadmap).

## Observability

- `skill_executions` stores each load: skill, version, step, role (workflow or supporting), router score and reasons, AI job, project, and the outcome (succeeded or failed from the AI job; *loaded* when no job wraps the step).
- The Skills dashboard shows totals, active and inactive skills, uses and success rate over 30 days, the most used skills, and skills that need attention (pending review, quality below 60, or more than 30% failed runs).
- Each skill's Usage tab lists its recent executions with the reasons it was picked.
- The API logs which skills each step loaded.

## API

| Method and path | What it does |
|---|---|
| `GET /skills` | Shared skills plus the selected project's skills, with domain, stages, agents, tools, quality and usage |
| `GET /skills/dashboard` | Counts, usage, top skills, skills needing attention |
| `GET /skills/tools` | Tool registry with availability |
| `GET /skills/evaluation` | Routing evaluation of the whole library |
| `GET /skills/export` | Every visible skill as SKILL.md content (JSON bundle) |
| `POST /skills/route` | Routing preview: `{ stage, text, tags?, priority? }` |
| `POST /skills` | Create a knowledge skill: `{ content, scope }` |
| `POST /skills/import` | Import a SKILL.md for review |
| `GET /skills/:id` | Detail with content, tools, dependencies and users |
| `GET /skills/:id/versions` · `usage` · `quality` · `export` | History, executions, quality, one SKILL.md |
| `POST /skills/:id/versions` | Save a new version (or a version for review) |
| `POST /skills/:id/versions/:versionId/approve` · `reject` | Review (admins) |
| `POST /skills/:id/activate` · `deactivate` · `rollback` | Activation and rollback |

All under `/api/v1`. The selected project comes from the usual `x-project-id` header and is access-checked. MCP clients get `list_skills` and `recommend_skills` (see [mcp.md](mcp.md)).

## How the requested skill areas map to the library

Overlapping topics were merged into one deeper skill rather than split into thin ones:

| Requested | Covered by |
|---|---|
| Requirement completeness, ambiguity, gap analysis | Requirement Completeness and Ambiguity Review |
| Positive and negative testing | Positive and Negative Testing |
| Error guessing, edge case identification | Error Guessing and Edge Cases |
| Test case optimisation, duplication detection | Test Suite Optimisation and Deduplication |
| Test coverage analysis, test case review | the Coverage Analysis and Test Case Review workflow skills, plus Requirement Traceability |
| System, end-to-end, business workflow testing | End-to-End and Business Workflow Testing |
| Compatibility, cross-browser, responsive UI | Cross-Browser and Responsive Testing |
| Database functional, data integrity, transaction testing, SQL validation | Database and Data Integrity Testing |
| API schema validation, contract testing | API Contract and Schema Testing |
| HTTP status and response validation, request and response validation, API regression | REST API Testing |
| API negative testing (and rate limits, resilience) | API Negative and Resilience Testing |
| Microservices, event-driven, message queue testing | Microservices and Event-Driven Testing |
| Authentication, session management | Authentication and Session Testing |
| Authorization, access control | Authorization and Access Control Testing |
| SQL injection, XSS, input validation | Injection and Cross-Site Scripting Testing |
| CSRF, security headers, security configuration review | CSRF, Security Headers and Configuration Review |
| Load, stress, spike, endurance, scalability, capacity, concurrent users | Performance Test Strategy (types and workload) and Load and Stress Test Scripting |
| Response time, throughput, bottlenecks, database performance, result interpretation | Performance Results Analysis and Bottlenecks |
| Selenium automation, browser session management | Automation Framework Design |
| Dynamic element handling | Locator Strategy and Dynamic Elements |
| Semantic HTML, ARIA, screen reader | Screen Reader and ARIA Validation |
| Colour contrast, accessible forms, responsive accessibility | Accessible Forms, Contrast and Responsive Accessibility |
| Android, iOS, mobile UI, device and OS compatibility, mobile session management | Mobile Application Testing |
| Network conditions, mobile performance | Mobile Network, Offline and Performance Testing |
| Mobile API and mobile accessibility | REST API Testing and the accessibility skills, which list mobile cases |
| Data migration, reconciliation | Data Migration and Reconciliation Testing |
| ETL, data pipelines, reporting validation | ETL, Data Pipeline and Reporting Validation |
| Distributed systems, integration workflows | Integration Testing, Microservices and Event-Driven Testing |
| LLM quality, hallucination, AI output and structured output validation | LLM Output Quality and Hallucination Evaluation |
| Prompt testing, prompt injection, AI safety | Prompt Injection and AI Safety Testing |
| RAG evaluation, retrieval quality | RAG and Retrieval Quality Evaluation |
| Agent, multi-agent and MCP tool testing | AI Agent, Multi-Agent and MCP Tool Testing |
| AI regression, latency, token cost, model comparison | LLM Regression, Latency and Cost Evaluation |
| Defect classification, severity and priority | Defect Classification, Severity and Priority |
| Root cause, failure pattern, test failure investigation | Root Cause and Failure Pattern Analysis (with the Failure Triage workflow skill) |
| Duplicate defect detection | the Duplicate Detection workflow skill |
| Regression impact analysis | Regression Test Selection and Impact Analysis |
| Quality risk assessment, test execution reporting, quality metrics | Release Readiness Assessment, Test Execution Reporting and Quality Metrics |

## Library

### Requirement engineering

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| Acceptance Criteria Validation | `acceptance-criteria-validation` | knowledge | requirement-analysis, work-item-assessment, test-scenario-design | llm-gateway |
| Business Rule Analysis | `business-rule-analysis` | knowledge | requirement-analysis, test-scenario-design, test-case-generation | llm-gateway |
| Non-Functional Requirement Analysis | `non-functional-requirement-analysis` | knowledge | requirement-analysis, test-scenario-design, coverage-analysis | llm-gateway |
| Requirement Analysis | `requirement-analysis` | workflow | requirement-analysis | – |
| Requirement Completeness and Ambiguity Review | `requirement-completeness-ambiguity` | knowledge | requirement-analysis, work-item-assessment | llm-gateway |
| Requirement Risk Assessment | `requirement-risk-assessment` | knowledge | requirement-analysis, work-item-assessment, test-scenario-design | llm-gateway |
| Requirement Traceability | `requirement-traceability` | knowledge | coverage-analysis, test-scenario-design, quality-insights | llm-gateway |
| Testability Assessment | `testability-assessment` | knowledge | requirement-analysis, work-item-assessment | llm-gateway |
| User Story Analysis | `user-story-analysis` | knowledge | requirement-analysis, work-item-assessment | llm-gateway |
| Work Item Assessment | `work-item-assessment` | workflow | work-item-assessment | – |

### Test design

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| Boundary Value Analysis | `boundary-value-analysis` | knowledge | test-scenario-design, test-case-generation, test-case-review, coverage-analysis | pytest, playwright |
| Coverage Analysis | `coverage-analysis` | workflow | coverage-analysis | – |
| Decision Table Testing | `decision-table-testing` | knowledge | test-scenario-design, test-case-generation, test-case-review | pytest |
| Equivalence Partitioning | `equivalence-partitioning` | knowledge | test-scenario-design, test-case-generation, test-case-review | pytest |
| Error Guessing and Edge Cases | `error-guessing-edge-cases` | knowledge | test-scenario-design, test-case-generation, test-case-review | playwright, pytest |
| Exploratory Test Design | `exploratory-test-design` | knowledge | test-scenario-design, coverage-analysis | playwright |
| Positive and Negative Testing | `negative-testing` | knowledge | test-scenario-design, test-case-generation, test-case-review, coverage-analysis | pytest, playwright |
| Pairwise Testing | `pairwise-testing` | knowledge | test-scenario-design, test-case-generation, coverage-analysis | pytest |
| Risk-Based Testing | `risk-based-testing` | knowledge | test-scenario-design, coverage-analysis, quality-insights | llm-gateway |
| State Transition Testing | `state-transition-testing` | knowledge | test-scenario-design, test-case-generation, test-case-review | pytest, playwright |
| Test Case Generation | `test-case-generation` | workflow | test-case-generation | – |
| Test Case Review | `test-case-review` | workflow | test-case-review | – |
| Test Data Design | `test-data-design` | knowledge | test-case-generation, test-scenario-design, playwright-python-script | pytest, sql |
| Test Scenario Design | `test-scenario-design` | workflow | test-scenario-design | – |
| Test Suite Optimisation and Deduplication | `test-suite-optimisation` | knowledge | test-case-review, coverage-analysis, quality-insights | llm-gateway |

### Functional testing

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| Cross-Browser and Responsive Testing | `cross-browser-responsive-testing` | knowledge | test-scenario-design, test-case-generation, playwright-python-script | playwright, lighthouse |
| End-to-End and Business Workflow Testing | `end-to-end-workflow-testing` | knowledge | test-scenario-design, test-case-generation, playwright-python-script | playwright, pytest |
| Integration Testing | `integration-testing` | knowledge | test-scenario-design, test-case-generation, failure-triage | pytest, requests, playwright |
| Regression Test Selection and Impact Analysis | `regression-test-selection` | knowledge | test-scenario-design, coverage-analysis, quality-insights, failure-triage | playwright, pytest |
| Smoke and Sanity Testing | `smoke-sanity-testing` | knowledge | test-scenario-design, coverage-analysis, quality-insights | playwright, pytest |
| User Acceptance Testing | `user-acceptance-testing` | knowledge | test-scenario-design, coverage-analysis | llm-gateway |

### API and backend

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| API Contract and Schema Testing | `api-contract-schema-testing` | knowledge | test-scenario-design, test-case-generation, test-case-review | pytest, requests, playwright |
| API Negative and Resilience Testing | `api-negative-testing` | knowledge | test-case-generation, test-scenario-design, test-case-review | pytest, requests, playwright |
| GraphQL Testing | `graphql-testing` | knowledge | test-scenario-design, test-case-generation, test-case-review | playwright, requests, pytest |
| Microservices and Event-Driven Testing | `microservices-event-driven-testing` | knowledge | test-scenario-design, test-case-generation, failure-triage | pytest |
| REST API Testing | `rest-api-testing` | knowledge | test-scenario-design, test-case-generation, test-case-review, failure-triage | playwright, requests, pytest, newman |

### UI automation

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| Automation Framework Design | `automation-framework-design` | knowledge | playwright-python-script, test-healing | playwright, pytest, selenium |
| Browser Console and Network Analysis | `browser-console-network-analysis` | knowledge | failure-triage, test-healing, playwright-python-script, defect-report | playwright |
| Flaky Test Detection | `flaky-test-detection` | knowledge | failure-triage, test-healing, quality-insights | playwright, pytest |
| Form, File Upload and Download Testing | `form-file-testing` | knowledge | test-case-generation, playwright-python-script, test-scenario-design | playwright, pytest |
| Locator Strategy and Dynamic Elements | `locator-strategy` | knowledge | playwright-python-script, test-healing | playwright |
| Page Object Model Design | `page-object-model-design` | knowledge | playwright-python-script, test-healing | playwright, pytest |
| Playwright Python Script | `playwright-python-script` | workflow | playwright-python-script | – |
| Test Healing | `test-healing` | workflow | test-healing | – |
| Screenshot and Visual Validation | `visual-validation` | knowledge | playwright-python-script, test-case-generation, test-healing | playwright |

### Performance

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| API Performance Testing | `api-performance-testing` | knowledge | test-scenario-design, test-case-generation | k6, jmeter, playwright |
| Load and Stress Test Scripting | `load-stress-test-design` | knowledge | test-case-generation, test-scenario-design | k6, jmeter |
| Performance Results Analysis and Bottlenecks | `performance-results-analysis` | knowledge | quality-insights, failure-triage | k6, jmeter |
| Performance Test Strategy | `performance-test-strategy` | knowledge | requirement-analysis, test-scenario-design, coverage-analysis | k6, jmeter |

### Security

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| Authentication and Session Testing | `authentication-session-testing` | knowledge | test-scenario-design, test-case-generation, test-case-review | playwright, requests, pytest |
| Authorization and Access Control Testing | `authorization-access-control-testing` | knowledge | requirement-analysis, test-scenario-design, test-case-generation, test-case-review, coverage-analysis | pytest, requests, playwright |
| CSRF, Security Headers and Configuration Review | `csrf-security-headers` | knowledge | test-case-generation, test-scenario-design, test-case-review | owasp-zap, playwright, requests |
| Dependency Vulnerability Assessment | `dependency-vulnerability-assessment` | knowledge | quality-insights, failure-triage, coverage-analysis | llm-gateway |
| Injection and Cross-Site Scripting Testing | `injection-xss-testing` | knowledge | test-case-generation, test-scenario-design, test-case-review | playwright, requests, owasp-zap |
| OWASP API Security Testing | `owasp-api-security-testing` | knowledge | test-scenario-design, test-case-generation, test-case-review | requests, playwright, pytest, owasp-zap |
| OWASP Web Application Security Testing | `owasp-web-security-testing` | knowledge | requirement-analysis, test-scenario-design, test-case-generation, test-case-review | owasp-zap, playwright, requests |

### Accessibility and usability

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| Accessible Forms, Contrast and Responsive Accessibility | `accessible-forms-contrast` | knowledge | test-case-generation, test-case-review, playwright-python-script | axe-core, playwright, lighthouse |
| Keyboard and Focus Testing | `keyboard-focus-testing` | knowledge | test-case-generation, playwright-python-script, test-scenario-design | playwright |
| Screen Reader and ARIA Validation | `screen-reader-aria-validation` | knowledge | test-case-generation, test-case-review, playwright-python-script | axe-core, playwright |
| Usability Evaluation | `usability-evaluation` | knowledge | test-scenario-design, test-case-review, quality-insights | playwright |
| WCAG Accessibility Testing | `wcag-accessibility-testing` | knowledge | requirement-analysis, test-scenario-design, test-case-generation, playwright-python-script, test-case-review | axe-core, playwright, lighthouse |

### Mobile

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| Mobile Application Testing | `mobile-app-testing` | knowledge | test-scenario-design, test-case-generation, requirement-analysis | appium |
| Mobile Network, Offline and Performance Testing | `mobile-network-performance` | knowledge | test-scenario-design, test-case-generation | appium, playwright |

### Data and enterprise systems

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| Data Migration and Reconciliation Testing | `data-migration-reconciliation` | knowledge | test-scenario-design, test-case-generation, coverage-analysis | sql, pytest |
| Database and Data Integrity Testing | `database-data-integrity-testing` | knowledge | test-case-generation, test-scenario-design, failure-triage | sql, pytest |
| ETL, Data Pipeline and Reporting Validation | `etl-data-pipeline-testing` | knowledge | test-scenario-design, test-case-generation, quality-insights | sql, pytest |
| Third-Party Integration Testing | `third-party-integration-testing` | knowledge | test-scenario-design, test-case-generation, failure-triage | pytest, requests, playwright |

### AI and LLM testing

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| AI Agent, Multi-Agent and MCP Tool Testing | `agent-mcp-workflow-testing` | knowledge | test-scenario-design, test-case-generation, failure-triage | llm-gateway, pytest |
| LLM Output Quality and Hallucination Evaluation | `llm-output-evaluation` | knowledge | test-scenario-design, test-case-generation, test-case-review, quality-insights | llm-gateway, pytest |
| LLM Regression, Latency and Cost Evaluation | `llm-regression-cost-testing` | knowledge | quality-insights, test-scenario-design | llm-gateway, pytest |
| Prompt Injection and AI Safety Testing | `prompt-injection-testing` | knowledge | test-scenario-design, test-case-generation, test-case-review | llm-gateway, pytest |
| RAG and Retrieval Quality Evaluation | `rag-evaluation` | knowledge | test-scenario-design, test-case-generation, quality-insights | llm-gateway, pytest |

### Defects and release quality

| Skill | Slug | Type | Workflow steps | Tools |
|---|---|---|---|---|
| Bug Report Quality | `bug-report-quality` | knowledge | defect-report, duplicate-detection | llm-gateway |
| Defect Classification, Severity and Priority | `defect-classification-severity` | knowledge | defect-report, failure-triage, duplicate-detection | llm-gateway |
| Defect Report | `defect-report` | workflow | defect-report | – |
| Duplicate Detection | `duplicate-detection` | workflow | duplicate-detection | – |
| Failure Triage | `failure-triage` | workflow | failure-triage | – |
| Quality Insights | `quality-insights` | workflow | quality-insights | – |
| Release Readiness Assessment | `release-readiness-assessment` | knowledge | quality-insights, coverage-analysis | llm-gateway |
| Root Cause and Failure Pattern Analysis | `root-cause-analysis` | knowledge | failure-triage, defect-report, quality-insights | playwright, llm-gateway |
| Test Execution Reporting and Quality Metrics | `test-reporting-metrics` | knowledge | quality-insights | llm-gateway |


## LangGraph, LangChain, LiteLLM and MCP

- **LangGraph** already orchestrates failure investigation; its triage and defect nodes call `SkillPromptService.load` like every other step, so they get routed skills too. The other steps are single model calls and do not need a graph.
- **LangChain** is not added. Routing, loading and validation are a few hundred lines of plain TypeScript with no dependency; LangChain would add abstraction without a capability the platform needs today.
- **LiteLLM** carries every skill-driven call to Gemini; nothing in the engine is provider specific.
- **MCP**: the read-only MCP server exposes `list_skills` and `recommend_skills`, so external agents can discover skills and ask which ones fit their input.

## Limits

- Routing is lexical. A requirement that never uses the words a skill knows will not select it; add triggers or keywords, and check the routing preview.
- Quality scores measure structure, metadata, safety and routing, not the effect on model output.
- Tools other than Playwright are not executed by the platform; skills produce designs and scripts for them.
- Content scanning is pattern based; review is still required for imported and shared skills.
- Standards are applied as testing practice; nothing here certifies conformance to ISTQB, ISO, OWASP or WCAG.
