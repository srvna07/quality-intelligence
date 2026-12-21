---
name: Positive and Negative Testing
description: Pairs every allowed behaviour with the matching refused behaviour, covering invalid input, missing permissions, wrong state and failed dependencies, with specific expected errors.
domain: test-design
category: Test types
stages: [test-scenario-design, test-case-generation, test-case-review, coverage-analysis]
keywords: [negative, invalid, error, refused, rejected, denied, validation, failure, unhappy, positive]
triggers: [must not, cannot, invalid, error message, rejected, refused, not allowed, denied, validation]
inputs: [Business rules, Data inputs, Permissions, States]
tools: [pytest, playwright]
standards: ["ISTQB Foundation Level (test types)", "ISO/IEC/IEEE 29119-4"]
evaluation:
  - stage: test-case-generation
    input: "Invalid card numbers are rejected with an error message. Users who are not allowed cannot delete the project."
---

# Positive and Negative Testing

## Purpose
Positive tests prove the feature works; negative tests prove it fails safely. Unhappy paths are where data corruption, confusing errors and security holes live.

## When to use
Use for every feature with inputs, permissions, states or dependencies. Required for forms, APIs, payments and administration.

## Inputs
Business rules, data inputs, permission rules and states.

## Method
1. For each behaviour, write the positive case with typical valid data.
2. Write negative cases by category: invalid input (each invalid partition), missing required input, wrong permission, wrong state, duplicate action, failed dependency (service down, timeout).
3. State the expected refusal precisely: message text or code, HTTP status, no state change, nothing partially saved.
4. Check that the user can recover (correct input and retry) after each refusal.
5. Keep negative tests independent; one invalid condition per test.

## Techniques
- Positive and negative pairing.
- Invalid equivalence partitions.
- Dependency failure injection.

## Standards
ISTQB covers positive and negative testing within functional test design; ISO/IEC/IEEE 29119-4 techniques supply the invalid partitions.

## Tools
pytest for API refusals (status codes, error bodies); Playwright for UI validation messages.

## Output
Scenarios typed positive and negative; negative test cases name the rule broken and the exact expected refusal.

## Quality checks
- Each positive behaviour has at least one negative partner.
- Expected refusals are specific and check that nothing changed.
- Recovery after refusal is tested for user-facing flows.

## Error handling
When the specified error message is unknown, expect a clear refusal and record the question about wording.

## Security
Permission negatives (another user's data, lower role) are mandatory for any data access.

## Limitations
Negative space is infinite; prioritise by risk.

## Example
Delete project: positive as owner; negative as viewer (403, project remains), when already deleted (404), while a run is in progress (refused with a reason).

## Anti-patterns
- "An error is shown" as the only expected result.
- Several invalid inputs in one test.
- Skipping negatives because the UI hides the button.
