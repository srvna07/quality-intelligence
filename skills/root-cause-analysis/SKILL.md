---
name: Root Cause and Failure Pattern Analysis
description: Investigates test failures and defects systematically (evidence, timeline, hypotheses, 5 whys, fishbone) to find root causes and recurring failure patterns, not just symptoms.
domain: defect-release
category: Failure investigation
stages: [failure-triage, defect-report, quality-insights]
keywords: [root, cause, rca, why, pattern, recurring, investigation, hypothesis, timeline, evidence]
triggers: [root cause, why did it fail, keeps failing, recurring, same error again, failure pattern, regression introduced]
inputs: [Failure evidence (logs, traces, screenshots), Recent changes, Run history]
tools: [playwright, llm-gateway]
standards: ["ISTQB defect management (root cause analysis)", "5 Whys", "Ishikawa (fishbone) analysis"]
evaluation:
  - stage: failure-triage
    input: "The same error again: this test keeps failing after the last deploy; find the root cause and failure pattern."
---

# Root Cause and Failure Pattern Analysis

## Purpose
Fixing symptoms brings the same failure back. Root cause analysis finds the change, condition or gap that caused it, and patterns show what to prevent.

## When to use
Use for failed test runs, escaped defects, recurring failures and incidents.

## Inputs
Failure evidence (logs, traces, screenshots), recent changes and run history.

## Method
1. Establish facts: what failed, where, when first seen, how often, which environment and build.
2. Build a timeline against recent changes (code, configuration, data, dependencies, environment).
3. Form hypotheses and test each against the evidence; discard those the evidence contradicts.
4. Ask why repeatedly (5 whys) from the symptom to a cause you can act on.
5. Use fishbone categories to avoid tunnel vision: code, test, data, environment, dependency, process.
6. Look across failures for patterns: same component, same error, same time of day, same browser.
7. State the root cause, the confidence level and the prevention (test, monitor, process change).

## Techniques
- Evidence-led hypothesis testing.
- 5 whys.
- Fishbone categories.
- Cross-failure clustering.

## Standards
ISTQB includes root cause analysis in defect management; 5 whys and Ishikawa diagrams are standard quality tools.

## Tools
Playwright traces for UI evidence; the LLM gateway for summarising logs.

## Output
Triage gives the category, the root cause with evidence and confidence, and a recommended action; insights describe recurring patterns.

## Quality checks
- The cause is supported by specific evidence.
- Confidence is stated.
- Prevention is proposed, not only the fix.

## Error handling
When evidence is insufficient, list the next diagnostic step instead of naming a cause.

## Security
Logs are summarised without secrets or personal data.

## Limitations
Complex incidents can have several contributing causes; list them.

## Example
Five checkout tests fail since build 812; timeline shows a payment SDK upgrade; error shows a renamed field; root cause: contract change; prevention: contract test on the payment response.

## Anti-patterns
- Stopping at "the test failed because the button was not found".
- Blaming the environment without evidence.
- Fixing the instance and ignoring the pattern.
