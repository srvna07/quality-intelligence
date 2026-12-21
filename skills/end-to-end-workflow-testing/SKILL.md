---
name: End-to-End and Business Workflow Testing
description: Tests complete business journeys across UI, APIs, services and data from the user's first action to the final business outcome, including handoffs between roles.
domain: functional
category: System and end-to-end testing
stages: [test-scenario-design, test-case-generation, playwright-python-script]
keywords: [journey, workflow, process, flow, handoff, approval, order, lifecycle, system]
triggers: [end to end, journey, from order to, workflow, approval process, checkout, onboarding, fulfilment]
inputs: [Business process, Roles, Systems involved, Final outcomes]
tools: [playwright, pytest]
standards: ["ISTQB system testing", "ISO/IEC/IEEE 29119-4 (scenario testing)"]
evaluation:
  - stage: test-scenario-design
    input: "End to end journey: shopper completes checkout, warehouse fulfilment ships it, and finance approval process issues the invoice."
---

# End-to-End and Business Workflow Testing

## Purpose
Users and the business care about outcomes, not screens. End-to-end tests prove the whole process delivers the outcome across every system and role.

## When to use
Use for core business processes: checkout to fulfilment, onboarding, approval chains, refunds, subscription lifecycles.

## Inputs
The process steps, roles, systems involved and the final outcomes (order shipped, invoice issued, account active).

## Method
1. Describe the journey as steps with the actor and system for each.
2. Define the final business outcome and the evidence for it (status, record, document, message).
3. Choose a small set of journeys: main path, main alternative, and the most likely failure with recovery.
4. Verify state at each handoff, not only at the end.
5. Keep end-to-end tests few; push variations down to API and component tests.
6. Plan data setup and clean-up for every system touched.

## Techniques
- Scenario (use case) testing.
- Handoff verification.
- Test pyramid balancing: few end-to-end, many lower-level.

## Standards
ISTQB system testing covers end-to-end behaviour; 29119-4 describes scenario testing based on use cases.

## Tools
Playwright for UI steps and APIRequestContext for setup and checks; pytest to orchestrate.

## Output
Scenarios per journey listing steps, roles and the outcome; test cases with checkpoints at each handoff.

## Quality checks
- Each journey ends with a business outcome check.
- Handoffs between roles or systems are verified.
- Variations are not all pushed into end-to-end tests.

## Error handling
If a step depends on an unavailable system, stub it and mark the journey as partially verified.

## Security
Each role in the journey uses its own least-privilege account.

## Limitations
End-to-end tests are slow and brittle; they confirm integration, not every rule.

## Example
Checkout to shipment: shopper pays, order is paid in the shop, warehouse receives the pick request, shipment updates the order to shipped and sends the email.

## Anti-patterns
- Hundreds of end-to-end tests for every variation.
- Only checking the confirmation page, not the business outcome.
- One shared admin account for every role.
