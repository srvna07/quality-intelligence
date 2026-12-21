---
name: Requirement Traceability
description: Builds and checks bidirectional links between requirements, acceptance criteria, scenarios, test cases, scripts and defects to expose untested scope and orphaned tests.
domain: requirements
category: Traceability
stages: [coverage-analysis, test-scenario-design, quality-insights]
keywords: [traceability, matrix, coverage, orphan, link, mapping, untested, criteria]
triggers: [traceability, coverage gap, not covered, untested, orphan]
inputs: [Requirements with criteria, Scenarios and their covered criteria, Test cases and scripts, Defects]
tools: [llm-gateway]
standards: ["ISTQB traceability", "ISO/IEC/IEEE 29119-3 (test documentation)", "DO-178C style bidirectional traceability concept"]
evaluation:
  - stage: coverage-analysis
    input: "Find untested acceptance criteria and orphan test cases in the traceability matrix."
---

# Requirement Traceability

## Purpose
Show, for each requirement, what proves it works, and for each test, why it exists. Gaps in either direction are risks: untested scope or wasted tests.

## When to use
Use for coverage analysis, release readiness, audits and whenever requirements change after tests exist.

## Inputs
Requirements with their criteria, scenarios with covered criteria, test cases, scripts, last run results and linked defects.

## Method
1. Build forward links: criterion to scenario to test case to script to latest result.
2. Build backward links: each test case to the criterion it verifies.
3. Flag criteria with no scenario, scenarios with no test case, and test cases with no script where automation is expected.
4. Flag orphans: tests linked to deleted or changed criteria.
5. Weight gaps by requirement priority and risk.
6. Recommend the next test to write for each gap.

## Techniques
- Bidirectional traceability matrix.
- Impact analysis: when a criterion changes, list the tests to review.
- Coverage by criterion, not by count of tests.

## Standards
ISTQB recommends traceability between test basis and testware for coverage and impact analysis. ISO/IEC/IEEE 29119-3 defines the test documentation that holds these links.

## Tools
Uses data already in Quality Intelligence; no external tool.

## Output
Coverage analysis lists each uncovered criterion with its priority and a suggested scenario; insights mention orphan tests and changed criteria.

## Quality checks
- Coverage is measured per criterion.
- Each gap names the missing link level.
- Recommendations are ordered by priority and risk.

## Error handling
If links are missing because data was imported without criteria mapping, report that limitation instead of declaring zero coverage.

## Security
Security and privacy criteria are never reported as covered by tests that only check the happy path.

## Limitations
A link proves intent, not quality; a linked test can still be weak.

## Example
Criterion "link expires after 1 hour" has a scenario but no test case: gap at test case level, priority high.

## Anti-patterns
- Counting tests per requirement as coverage.
- Linking every test to every criterion to make the matrix green.
- Ignoring links when criteria are edited.
