---
name: Risk-Based Testing
description: Orders and sizes test work by product risk, picking techniques and depth per risk level and making residual risk explicit for release decisions.
domain: test-design
category: Test strategy
stages: [test-scenario-design, coverage-analysis, quality-insights]
keywords: [risk, prioritise, priority, depth, exposure, residual, critical, mitigation]
triggers: [critical, high risk, priority, most important, release risk, payment, security]
priorities: [critical, high]
dependsOn: [requirement-risk-assessment]
inputs: [Risk list with exposure, Scenarios, Time available]
tools: [llm-gateway]
standards: ["ISTQB risk-based testing", "ISO/IEC/IEEE 29119-2"]
evaluation:
  - stage: test-scenario-design
    input: "Critical payment feature; prioritise scenarios by release risk. Priority: critical"
---

# Risk-Based Testing

## Purpose
Make sure the riskiest behaviour is tested first and deepest, and that whatever is left untested is a conscious, visible decision.

## When to use
Use for critical and high priority work, tight timelines and release planning.

## Inputs
The risk list with exposure (from Requirement Risk Assessment), current scenarios and the time available.

## Method
1. Sort risks by exposure.
2. Assign depth per level: high exposure gets several techniques (boundaries, decision tables, negative, security) and automation; medium gets main and negative paths; low gets smoke checks.
3. Map each scenario to the risk it mitigates; scenarios with no risk are candidates to drop or defer.
4. Order execution: highest exposure first, so partial runs still cover the most important risks.
5. Report residual risk: risks with no or partial coverage, stated plainly.

## Techniques
- Exposure-based prioritisation.
- Technique selection by risk level.
- Residual risk reporting.

## Standards
ISTQB and ISO/IEC/IEEE 29119-2 make product risk the basis for test planning, design and reporting.

## Tools
Analysis only.

## Output
Scenario priorities follow exposure; scenario descriptions name the risk addressed; coverage and insights list residual risks.

## Quality checks
- Every high-exposure risk has at least one scenario.
- Each scenario names a risk.
- Residual risks are listed, not hidden.

## Error handling
Without exposure ratings, apply the Requirement Risk Assessment method first.

## Security
Security risks keep high depth even when likelihood is rated low.

## Limitations
Depends on the quality of the risk analysis; revisit after incidents and major changes.

## Example
Exposure 9 "double charge": BVA on amounts, state transition for payment status, concurrency test, automated regression. Exposure 2 "tooltip wording": smoke only.

## Anti-patterns
- Testing in the order features were built.
- Giving every risk the same depth.
- Shipping with untested high risks that nobody was told about.
