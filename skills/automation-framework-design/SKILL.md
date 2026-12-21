---
name: Automation Framework Design
description: "Designs maintainable automation: test layers, fixtures, configuration, data handling, parallel isolation, reporting and browser session management, for Playwright and Selenium suites."
domain: ui-automation
category: Automation design
stages: [playwright-python-script, test-healing]
keywords: [framework, fixture, configuration, parallel, isolation, session, storage, reporting, selenium, webdriver, ci]
triggers: [framework, fixtures, parallel, storage state, logged in session, selenium, webdriver, ci pipeline]
inputs: [Existing suite structure, Environments, CI constraints]
tools: [playwright, pytest, selenium]
standards: ["ISTQB Test Automation Engineer (generic test automation architecture)", "Test pyramid"]
evaluation:
  - stage: playwright-python-script
    input: "Reuse the logged in session with storage state and pytest fixtures so tests can run in parallel in the CI pipeline."
---

# Automation Framework Design

## Purpose
Scripts that each solve sign-in, data and configuration their own way become unmaintainable. A framework gives every test the same reliable foundations.

## When to use
Use when generating scripts that need sign-in, shared setup, multiple environments or parallel runs, and when advising on suite structure.

## Inputs
The existing suite structure, environments and CI constraints.

## Method
1. Layers: tests (intent), page and component objects (interaction), fixtures (setup), configuration (environment).
2. Sign-in once per worker and reuse storage state; never sign in through the UI in every test unless sign-in is under test.
3. Fixtures create and clean their own data; tests are independent and can run in any order and in parallel.
4. Configuration comes from environment variables (base URL, credentials) with safe defaults; no secrets in code.
5. Capture traces, screenshots and videos on failure; produce JUnit or HTML reports for CI.
6. For Selenium suites, apply the same layers with explicit waits and a driver fixture; recommend Playwright for new work when the team agrees.

## Techniques
- Layered architecture.
- Storage state reuse.
- Per-test data isolation.

## Standards
ISTQB Test Automation Engineer describes the generic test automation architecture; the test pyramid guides how many UI tests to have.

## Tools
Playwright with pytest-playwright fixtures; Selenium WebDriver where an existing suite uses it.

## Output
Scripts that use fixtures and configuration rather than inline setup, and notes on any shared fixture they need.

## Quality checks
- No credentials or URLs hard-coded.
- Tests are order-independent.
- Failure artefacts are captured.

## Error handling
If the environment lacks a way to create data via API, keep UI setup in fixtures and flag the slowdown.

## Security
Secrets only from environment variables or a secret store; storage state files are treated as credentials.

## Limitations
Framework changes affect every test; change them deliberately.

## Example
conftest.py creates an authenticated storage state per worker; tests request a fresh customer fixture via the API and run in parallel.

## Anti-patterns
- Signing in via the UI in every test.
- Tests that must run in a fixed order.
- Committing storage state files with live sessions.
