---
name: Requirement Risk Assessment
description: Rates each requirement and functional point by likelihood and impact of failure, so test depth, priority and order follow risk rather than habit.
domain: requirements
category: Risk analysis
stages: [requirement-analysis, work-item-assessment, test-scenario-design]
keywords: [risk, impact, likelihood, critical, severity, exposure, compliance, financial, regulatory, outage]
triggers: [payment, money, personal data, compliance, regulatory, critical, outage, security, health, legal]
priorities: [critical, high]
inputs: [Requirement and analysis, Priority, Change history, Known defects in the area]
tools: [llm-gateway]
standards: ["ISTQB risk-based testing", "ISO/IEC/IEEE 29119-2 (risk-based test process)", "ISO 31000 risk concepts"]
evaluation:
  - stage: requirement-analysis
    input: "Users pay with a saved card. Personal data must be stored according to compliance rules. Priority: critical"
---

# Requirement Risk Assessment

## Purpose
Spend testing effort where failure would hurt most. Risk drives which scenarios are written first, how deep they go and what blocks a release.

## When to use
Use for high or critical priority items and whenever a requirement touches money, personal data, security, regulation, health or availability.

## Inputs
The requirement, its analysis, priority, recent changes and known defects in the same area.

## Method
1. List product risks per functional point: what could go wrong for the user or the business.
2. Rate likelihood (1 to 3) from complexity, novelty, change volume, integrations and defect history.
3. Rate impact (1 to 3) from money, data, security, legal, reputation and number of users affected.
4. Compute exposure = likelihood x impact and sort descending.
5. Map exposure to test depth: 7 to 9 full technique coverage and automation; 4 to 6 main and negative paths; 1 to 3 smoke only.
6. Name the mitigation for each top risk: the scenario, check or monitor that reduces it.

## Techniques
- Likelihood and impact matrix.
- Failure mode thinking: how each step fails (timeouts, partial writes, duplicate submissions).
- Risk-based prioritisation of scenarios.

## Standards
ISTQB defines risk as likelihood times impact and uses it to choose techniques and depth. ISO/IEC/IEEE 29119-2 builds the test process around risk identification, analysis and treatment.

## Tools
Analysis only.

## Output
Put each risk into the risks field with its exposure and reason ("High: card charged twice if the confirmation request is retried"). Scenario design uses exposure as scenario priority.

## Quality checks
- Each risk names the harm, not just the feature.
- Likelihood and impact are each justified.
- The top risks each have a named mitigation.
- Priorities in later scenarios follow the exposure order.

## Error handling
If there is no information on likelihood, rate it medium and say why, rather than leaving the risk out.

## Security
Security and privacy risks are rated on impact even when likelihood seems low.

## Limitations
Ratings are judgements. Recalibrate them with production incidents and defect data.

## Example
"Pay with saved card": risk of double charge on retry (likelihood 2, impact 3, exposure 6); risk of card data shown to another user (1 x 3 = 3, but security, so tested in full).

## Anti-patterns
- Rating everything high.
- Using priority as a substitute for risk.
- Listing risks without saying which test addresses them.
