---
name: Browser Console and Network Analysis
description: Uses console messages, page errors, failed requests and the Playwright trace to explain UI failures and to add checks that pages load without errors.
domain: ui-automation
category: Diagnostics
stages: [failure-triage, test-healing, playwright-python-script, defect-report]
keywords: [console, network, request, response, trace, javascript, error, har, failed, cors]
triggers: [console error, network error, failed request, uncaught exception, cors, 404 on asset, trace, 500 from api]
inputs: [Playwright trace, Console log, Network log, Error message]
tools: [playwright]
standards: ["Playwright trace viewer", "Chrome DevTools Protocol concepts"]
evaluation:
  - stage: failure-triage
    input: "The trace shows an uncaught exception in the console and a failed request returning 500 from the api before the button appeared."
---

# Browser Console and Network Analysis

## Purpose
A UI symptom (button missing, spinner forever) usually has a cause in the console or network log. Reading them separates product defects from test defects.

## When to use
Use when triaging UI test failures, healing tests and generating scripts for pages that must load cleanly.

## Inputs
The Playwright trace, console log, network log and the error message.

## Method
1. List page errors (uncaught exceptions) and console errors around the failing step.
2. List failed or slow requests: status 4xx or 5xx, CORS errors, blocked or timed-out requests.
3. Correlate timing: did a request fail just before the element was expected?
4. Classify: product defect (API 500, JS exception), environment (DNS, certificate, service down), test defect (wrong locator, missing wait), data (record missing).
5. In generated scripts, attach listeners for page errors and failed requests to critical pages and fail the test on unexpected ones.

## Techniques
- Timeline correlation in the trace.
- Error classification.
- Clean-load assertions (no page errors, no failed first-party requests).

## Standards
The Playwright trace viewer records actions, console, network and DOM snapshots, the standard evidence for UI failures.

## Tools
Playwright page.on("pageerror"), page.on("requestfailed"), response listeners and trace files.

## Output
Triage names the failing request or exception as evidence; defect reports include method, URL path, status and the console message; scripts include clean-load checks where useful.

## Quality checks
- The cause cites a specific log entry.
- Third-party noise is separated from first-party errors.
- No secrets (tokens, cookies) are copied into reports.

## Error handling
If the trace is missing, say so and lower confidence; do not guess a cause.

## Security
Redact authorisation headers, cookies and tokens from any network excerpt.

## Limitations
Some failures leave no console or network trace (pure test timing issues).

## Example
"Pay button not visible": network log shows POST /api/cart 500 two seconds earlier; classification product defect; evidence included in the report.

## Anti-patterns
- Calling every timeout a flaky test.
- Copying full request headers with tokens into a defect.
- Failing tests on harmless third-party console warnings.
