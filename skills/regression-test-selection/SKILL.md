---
name: Regression Test Selection and Impact Analysis
description: Selects the regression tests a change needs from what it touches (code areas, shared components, data, integrations) and its risk, instead of rerunning everything or nothing.
domain: functional
category: Regression testing
stages: [test-scenario-design, coverage-analysis, quality-insights, failure-triage]
keywords: [regression, impact, change, affected, retest, selection, shared, component, release]
triggers: [regression, what could break, changed, refactor, upgrade, shared component, impact analysis, release]
inputs: [Change description, Affected components, Traceability links, Run history]
tools: [playwright, pytest]
standards: ["ISTQB regression testing and impact analysis", "ISO/IEC/IEEE 29119-2"]
evaluation:
  - stage: coverage-analysis
    input: "This refactor changed a shared component used by checkout and profile; which regression tests should run for the release?"
---

# Regression Test Selection and Impact Analysis

## Purpose
Changes break things far from where they were made. Impact analysis finds what could be affected; selection runs the tests that matter, in risk order.

## When to use
Use for every change before release, for dependency upgrades, refactors and shared component changes.

## Inputs
The change description, the components it touches, traceability links and run history.

## Method
1. List what changed: features, shared components, data structures, configuration, dependencies.
2. Trace forward to every requirement and test that uses those parts.
3. Add tests for areas with high defect history or flakiness near the change.
4. Classify selected tests: must-run (directly affected, high risk), should-run (indirect), optional.
5. Always include the smoke suite.
6. Report what was deliberately not run and why.

## Techniques
- Change impact analysis through traceability.
- Risk-ranked regression selection.
- Defect-prone area weighting.

## Standards
ISTQB defines regression testing and impact analysis; 29119-2 places regression selection in test planning.

## Tools
Playwright and pytest suites with tags for selection.

## Output
Coverage analysis lists the regression set with reasons; insights call out areas affected by recent changes with failing or missing tests.

## Quality checks
- Each selected test has a reason linked to the change.
- High-risk affected areas are in must-run.
- Skipped areas are reported.

## Error handling
If component-to-test links are unknown, widen the selection to the whole affected feature and say why.

## Security
Changes to authentication, permissions or data access always include the security regression tests.

## Limitations
Selection relies on traceability quality; hidden coupling may still break untested areas.

## Example
Shared address component changed: must-run checkout address and profile address tests; should-run invoice rendering; smoke suite always.

## Anti-patterns
- Running only the tests for the changed feature.
- Rerunning everything for every change until the suite is ignored.
- Not telling anyone what was skipped.
