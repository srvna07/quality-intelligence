---
name: Release Readiness Assessment
description: "Assesses whether a release can ship using exit criteria: coverage of critical requirements, pass rates, open defects by severity, flaky tests, pending reviews and residual risk."
domain: defect-release
category: Release quality
stages: [quality-insights, coverage-analysis]
keywords: [release, readiness, ship, exit, criteria, go, gate, residual, risk, blocker]
triggers: [release, ready to ship, go live, release readiness, exit criteria, go no go]
dependsOn: [risk-based-testing]
inputs: [Coverage, Latest run results, Open defects, Pending reviews, Risks]
tools: [llm-gateway]
standards: ["ISTQB exit criteria and test completion reporting", "ISO/IEC/IEEE 29119-3 test completion report"]
evaluation:
  - stage: quality-insights
    input: "Are we ready to ship? Give a go no go release readiness view against the exit criteria."
---

# Release Readiness Assessment

## Purpose
Turn quality data into a clear release recommendation with its reasons, so the decision is informed and the residual risk is accepted knowingly.

## When to use
Use before releases, at the end of a sprint, and when stakeholders ask whether a feature can ship.

## Inputs
Coverage, the latest run results, open defects, pending reviews and the risk list.

## Method
1. Check each exit criterion: critical and high requirements covered, automated pass rate above target, no open critical defects, high defects within limit, flaky tests below limit, no pending approvals on release scope.
2. Mark each criterion met, at risk or not met, with the number behind it.
3. Derive the verdict: ready, at risk (conditions to ship), or blocked.
4. List residual risks: untested high-risk areas, known defects shipping, deferred tests.
5. Recommend the shortest path to ready: the specific tests to run or defects to fix.

## Techniques
- Exit criteria evaluation.
- Residual risk statement.
- Gap-to-ready planning.

## Standards
ISTQB defines exit criteria and test completion reporting; 29119-3 describes the test completion report.

## Tools
Uses Quality Intelligence data (release readiness gates, coverage, runs, defects).

## Output
Insights give the verdict, each criterion with its number, residual risks and the next actions.

## Quality checks
- Each criterion cites a number.
- The verdict follows from the criteria.
- Residual risks are named, not hidden.

## Error handling
If data is stale (no recent run), the verdict is at most "at risk" and says why.

## Security
Open security defects are listed separately and block release when high or critical.

## Limitations
The recommendation informs the decision; the release owner decides.

## Example
Verdict at risk: coverage 96% of critical requirements (target 100%), pass rate 97%, 1 open high defect with workaround. Next: write tests for the 2 uncovered critical criteria.

## Anti-patterns
- "Looks good" without numbers.
- Changing criteria at the last minute to pass.
- Hiding known defects from the release decision.
