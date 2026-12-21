---
name: Flaky Test Detection
description: Identifies flaky tests from run history and failure patterns, finds root causes (timing, order, data, environment) and recommends fixes instead of retries.
domain: ui-automation
category: Test reliability
stages: [failure-triage, test-healing, quality-insights]
keywords: [flaky, intermittent, unstable, retry, timing, race, nondeterministic, rerun, quarantine]
triggers: [flaky, intermittent, sometimes fails, passes on retry, unstable test, random failure]
inputs: [Run history, Failure messages, Trace of failed and passed runs]
tools: [playwright, pytest]
standards: ["ISTQB Test Automation Engineer (reliability)", "Industry flaky test management practice"]
evaluation:
  - stage: failure-triage
    input: "This test is flaky: it sometimes fails with a timeout and passes on retry in the next run."
---

# Flaky Test Detection

## Purpose
A test that fails at random teaches people to ignore failures. Finding and fixing the cause restores trust in the suite.

## When to use
Use when a test passes and fails on the same code, passes on retry, or fails only in CI.

## Inputs
Run history, failure messages and traces of failed and passing runs.

## Method
1. Confirm flakiness: mixed results on the same commit or a pass on retry.
2. Compare failing and passing traces for the first point of difference.
3. Classify the cause: timing (missing wait, animation), order dependence (shared state), data (shared accounts, unique constraints), environment (slow service, resource limits), product race condition.
4. Recommend the fix for the cause: web-first assertions, isolated data, test independence, stubbing an unstable dependency, or a product bug report for real races.
5. Quarantine only with an owner and a date, and keep running it to measure.

## Techniques
- Pass/fail pattern analysis.
- Trace diffing.
- Cause taxonomy.

## Standards
ISTQB Test Automation Engineer treats reliability as a core quality of automated tests; quarantining with ownership is established practice.

## Tools
Playwright traces and retries (as a detector, not a fix); pytest with rerun reports.

## Output
Triage marks the failure as flaky with the probable cause; insights list flaky tests with failure rates; healing proposals fix the cause.

## Quality checks
- Flakiness is backed by history, not one failure.
- The cause is specific and evidenced.
- Real product races are reported as defects.

## Error handling
With too little history, classify as suspected flaky and ask for repeated runs.

## Security
No special concerns.

## Limitations
Rare races may need many runs to reproduce.

## Example
Fails 3 of 20 runs at "click Save": trace shows a toast covering the button; fix by waiting for the toast to disappear via assertion, not retries.

## Anti-patterns
- Adding retries and calling it fixed.
- Increasing timeouts everywhere.
- Quarantining with no owner.
