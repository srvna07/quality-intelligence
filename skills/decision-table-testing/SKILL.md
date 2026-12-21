---
name: Decision Table Testing
description: Models business rules with several conditions as a decision table, collapses impossible and redundant combinations, and derives one test per rule column.
domain: test-design
category: Specification-based techniques
stages: [test-scenario-design, test-case-generation, test-case-review]
keywords: [decision, table, combination, conditions, rules, eligibility, outcome, matrix]
triggers: [unless, only if, and also, depending on, eligible, if the user is, combination]
dependsOn: [business-rule-analysis]
inputs: [Business rules with conditions, Data inputs]
tools: [pytest]
standards: ["ISTQB Foundation Level (decision table testing)", "ISO/IEC/IEEE 29119-4"]
evaluation:
  - stage: test-scenario-design
    input: "Free shipping applies only if the customer is a member and the order is over 50 USD, unless the item is oversized."
---

# Decision Table Testing

## Purpose
Rules with several conditions fail in combinations nobody wrote down. A decision table lists every combination, finds the missing outcomes and gives one test per rule.

## When to use
Use when an outcome depends on two or more conditions: eligibility, pricing, permissions, routing or approval logic.

## Inputs
Business rules (from Business Rule Analysis) and condition values.

## Method
1. List conditions as rows (true or false, or a small set of values) and actions as rows below them.
2. Fill columns for every combination (2^n for boolean conditions).
3. Mark impossible combinations and remove them with a note.
4. Collapse columns where a condition does not matter ("don't care") to reduce tests.
5. Fill the expected action for each column from the rules; any column with no answer is a specification gap.
6. Derive one test case per remaining column.

## Techniques
- Full and collapsed (limited-entry) decision tables.
- Don't-care reduction.
- Gap detection: columns the specification does not answer.

## Standards
ISTQB and ISO/IEC/IEEE 29119-4 describe decision table testing, with coverage as the share of feasible columns tested.

## Tools
pytest parameterised tests map one row of parameters to each column.

## Output
Scenarios name the decision table and the columns they cover; test cases carry condition values and the expected action; unanswered columns become ambiguities.

## Quality checks
- Every feasible column is tested.
- Removed columns are justified as impossible or collapsed.
- Each expected action comes from a rule.

## Error handling
More than five boolean conditions makes the table unwieldy: split into smaller tables by independent rules, or use pairwise testing for low-risk parts.

## Security
Include columns where a privilege condition is false; refused actions are often the untested ones.

## Limitations
Tables cover combinations of stated conditions, not timing or ordering; use state transition testing for those.

## Example
Conditions: member (Y/N), total > 50 (Y/N), oversized (Y/N). Eight columns; the rule gives free shipping only for Y, Y, N. Seven tests expect paid shipping; the table also asks what oversized members pay.

## Anti-patterns
- Testing only the column that gives the benefit.
- Collapsing columns without checking the rules.
- Leaving unanswered columns out of the report.
