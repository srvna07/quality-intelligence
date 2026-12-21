---
name: Error Guessing and Edge Cases
description: Uses checklists of common failure causes (empty, duplicate, concurrent, interrupted, unusual characters, time zones) to add the edge cases specification techniques miss.
domain: test-design
category: Experience-based techniques
stages: [test-scenario-design, test-case-generation, test-case-review]
keywords: [edge, corner, unusual, empty, duplicate, concurrent, timeout, unicode, timezone, interrupted, refresh]
triggers: [double click, back button, refresh, timeout, time zone, special characters, emoji, empty list, duplicate, at the same time]
inputs: [Requirement and analysis, Known defect history, Platform details]
tools: [playwright, pytest]
standards: ["ISTQB Foundation Level (error guessing)", "ISTQB fault attacks"]
evaluation:
  - stage: test-case-generation
    input: "What happens if the user presses the back button or refreshes during payment, or submits the form twice at the same time?"
---

# Error Guessing and Edge Cases

## Purpose
Specification techniques cover what is written. Experienced testers also probe what usually goes wrong. Structured error guessing makes that experience repeatable.

## When to use
Use for every feature after the specification-based scenarios exist, and always for forms, payments, uploads and multi-step flows.

## Inputs
The requirement and its analysis, any defect history for the area and the platforms in scope.

## Method
1. Walk the fault checklist for each input and step: empty, whitespace only, very long, special and non-Latin characters, emoji, leading zeros, negative numbers, decimals where integers are expected.
2. Interaction faults: double submit, back button, refresh mid-flow, two tabs, session expiry mid-flow, network loss and retry.
3. Data faults: duplicates, missing related records, deleted references, very large lists, first and last item.
4. Time faults: time zones, daylight saving changes, end of month and year, leap day, clock skew.
5. Concurrency: two users editing the same record, simultaneous purchases of the last item.
6. Keep only edge cases that are plausible for this feature and say why each matters.

## Techniques
- Fault attack checklists.
- Defect taxonomy from past incidents.
- Interruption and concurrency attacks.

## Standards
ISTQB lists error guessing and fault attacks as experience-based techniques that complement systematic ones.

## Tools
Playwright for interruption, multi-tab and network simulations; pytest for API concurrency checks.

## Output
Edge-type scenarios and test cases, each stating the fault it targets and the expected safe behaviour.

## Quality checks
- Each edge case states why it is plausible here.
- Interruption cases check that no data is duplicated or lost.
- Expected results describe safe, specific behaviour.

## Error handling
If an edge case has no specified behaviour, record the question rather than inventing the expected result.

## Security
Interruption and double-submit cases also check that money or privileges are not granted twice.

## Limitations
Quality depends on the checklist and history; it is not systematic coverage on its own.

## Example
Payment: double click on Pay creates one charge; refresh after redirect shows the order, not a second payment form; expired session during payment returns to a safe state.

## Anti-patterns
- Adding every checklist item without judging relevance.
- Writing "system should handle it gracefully" as the expected result.
- Replacing specification-based techniques with guessing.
