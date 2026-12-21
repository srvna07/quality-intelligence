---
name: Smoke and Sanity Testing
description: Defines a short smoke suite that proves a build is testable and a narrow sanity check that proves a specific fix or change works, with clear pass and stop rules.
domain: functional
category: Build verification
stages: [test-scenario-design, coverage-analysis, quality-insights]
keywords: [smoke, sanity, build, deployment, verification, critical, hotfix, quick]
triggers: [smoke test, sanity check, after deployment, hotfix, build verification, quick check]
inputs: [Critical user journeys, Changed area, Deployment details]
tools: [playwright, pytest]
standards: ["ISTQB confirmation and smoke testing", "Continuous delivery deployment verification"]
evaluation:
  - stage: test-scenario-design
    input: "We need a smoke test after deployment and a sanity check for the hotfix to the login page."
---

# Smoke and Sanity Testing

## Purpose
Stop broken builds early and confirm a fix quickly. Smoke tests are broad and shallow; sanity tests are narrow and focused on the change.

## When to use
Smoke: after every deployment to a test or production environment. Sanity: after a bug fix or small change, before running deeper suites.

## Inputs
The critical journeys, the changed area and the deployment details.

## Method
1. Smoke: list the 5 to 15 journeys that must work for anyone to use the product (sign in, main navigation, the core transaction, key integrations reachable).
2. Keep each smoke test independent and under a minute; no deep data variations.
3. Define the stop rule: any smoke failure blocks further testing and the release.
4. Sanity: for the specific change, test the fixed behaviour and its immediate neighbours.
5. Run smoke against production only with read-only or dedicated test accounts.

## Techniques
- Critical path selection.
- Change-focused confirmation testing.
- Fast-fail ordering.

## Standards
ISTQB describes smoke testing as a build verification step and confirmation testing as re-testing a fix. Continuous delivery practice runs smoke checks as deployment gates.

## Tools
Playwright for UI journeys; pytest for health and API checks.

## Output
Smoke-tagged scenarios for critical journeys; sanity scenarios for changed behaviour; quality insights report whether the latest smoke run passed.

## Quality checks
- The smoke suite covers each critical journey once.
- It runs in minutes, not hours.
- Production smoke checks change no real data.

## Error handling
If a smoke failure is caused by environment problems, report it as an environment issue rather than a product defect, but still stop.

## Security
Production smoke accounts have minimal permissions and no access to customer data.

## Limitations
Passing smoke proves the build is testable, not that it is correct.

## Example
Smoke: sign in, open dashboard, create and delete a draft item, call the health endpoint. Sanity for a login fix: valid login, wrong password message, locked account message.

## Anti-patterns
- A "smoke" suite that takes an hour.
- Running smoke with an admin account in production.
- Skipping sanity because the full regression will run later.
