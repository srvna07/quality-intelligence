---
name: Test Execution Reporting and Quality Metrics
description: Reports test progress and product quality with meaningful metrics (coverage, pass rate trends, defect density, escape rate, flakiness, mean time to repair) and avoids vanity metrics.
domain: defect-release
category: Quality metrics
stages: [quality-insights]
keywords: [metrics, report, trend, kpi, pass, rate, density, escape, dashboard, progress, quality]
triggers: [test report, quality metrics, kpi, trend, weekly report, test progress, dashboard]
inputs: [Run history, Coverage, Defects, Releases]
tools: [llm-gateway]
standards: ["ISTQB test monitoring and control", "ISO/IEC/IEEE 29119-3 test status report", "ISO/IEC 25023 quality measures"]
evaluation:
  - stage: quality-insights
    input: "Write the weekly test report with quality metrics, trends and kpi for the test progress dashboard."
---

# Test Execution Reporting and Quality Metrics

## Purpose
Metrics should change decisions. Good reports show trends and risks in a few numbers; bad ones count tests.

## When to use
Use for status reports, quality insights, retrospectives and management dashboards.

## Inputs
Run history, coverage, defects and release data.

## Method
1. Pick metrics that answer questions: are we covering the right things (requirement coverage by priority), is quality improving (pass rate trend, defect arrival and closure trend), are tests trustworthy (flaky rate), are defects escaping (production defects per release), how fast do we fix (mean time to repair).
2. Show trends over time rather than single values.
3. Put each metric next to its target and say whether it moved in the right direction.
4. Explain the cause of significant changes.
5. End with risks and recommended actions.

## Techniques
- Question-driven metric selection (goal, question, metric).
- Trend analysis.
- Target comparison.

## Standards
ISTQB test monitoring and control; 29119-3 test status reports; ISO/IEC 25023 defines measures for product quality.

## Tools
Uses Quality Intelligence data.

## Output
Quality insights with a short headline, three to five metrics with trends and targets, risks and recommendations.

## Quality checks
- Each metric answers a stated question.
- Trends, not snapshots.
- Recommendations follow from the numbers.

## Error handling
With too little history for a trend, say so and report the current value only.

## Security
Reports do not include personal data or secrets from logs.

## Limitations
Metrics can be gamed; use several together.

## Example
Pass rate 94% to 97% over 4 weeks; flaky rate 6% to 3% after locator fixes; 2 production defects last release, both in areas with no automated tests. Recommend automating the refund flow.

## Anti-patterns
- Reporting number of test cases as progress.
- Single numbers without trend or target.
- Dashboards nobody acts on.
