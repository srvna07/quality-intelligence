---
name: User Acceptance Testing
description: Plans acceptance testing with business users around real tasks and acceptance criteria, with entry and exit criteria and a clear sign-off record.
domain: functional
category: Acceptance testing
stages: [test-scenario-design, coverage-analysis]
keywords: [acceptance, uat, sign-off, business, stakeholder, operational, contract, beta]
triggers: [user acceptance, uat, sign off, business users, acceptance testing, go live]
inputs: [Acceptance criteria, Business tasks, Users available]
tools: [llm-gateway]
standards: ["ISTQB acceptance testing (user, operational, contractual, regulatory, alpha and beta)"]
evaluation:
  - stage: test-scenario-design
    input: "Plan user acceptance testing with business users before go live and capture their sign off."
---

# User Acceptance Testing

## Purpose
Confirm with the people who will use the product that it lets them do their job, and record a clear acceptance decision.

## When to use
Use before go-live of business-facing features, for contractual or regulatory acceptance, and for beta programmes.

## Inputs
Acceptance criteria, the business tasks users perform and the users available.

## Method
1. Choose the acceptance type: user, operational (backup, monitoring, support), contractual, regulatory, alpha or beta.
2. Write scenarios as real business tasks in the users' language, not as test steps.
3. Define entry criteria (system tested, data ready, users trained) and exit criteria (all critical tasks pass, no open critical defects).
4. Prepare realistic but synthetic data.
5. Capture results per scenario with the user's comments.
6. Record the sign-off decision, open issues and any accepted risks.

## Techniques
- Task-based scenarios.
- Entry and exit criteria.
- Sign-off with accepted risks.

## Standards
ISTQB lists acceptance testing types and places them at the end of the lifecycle with business stakeholders.

## Tools
Analysis and planning only.

## Output
Acceptance scenarios written as tasks; coverage analysis maps them to criteria; open issues and accepted risks are recorded.

## Quality checks
- Scenarios use business language.
- Entry and exit criteria are explicit.
- Sign-off lists accepted risks.

## Error handling
If users are unavailable, do not let testers sign off on their behalf; record the gap.

## Security
UAT environments use synthetic data and access limited to named participants.

## Limitations
UAT is not a substitute for system testing; it confirms fitness for use.

## Example
"Finance clerk issues a credit note for a returned order and sees it on the customer statement." Exit: all finance tasks pass, no critical defects open.

## Anti-patterns
- UAT scripts that are copies of system test cases.
- Testers performing UAT for the business.
- Sign-off with no record of open issues.
