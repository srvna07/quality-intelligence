---
name: Boundary Value Analysis
description: Derives test values at and around every numeric, length, date and count limit using two- and three-value boundary analysis, including invalid ranges.
domain: test-design
category: Specification-based techniques
stages: [test-scenario-design, test-case-generation, test-case-review, coverage-analysis]
keywords: [boundary, limit, minimum, maximum, range, length, threshold, characters, edge, overflow]
triggers: [at least, at most, up to, no more than, between, minimum, maximum, characters, limit, over, under]
dependsOn: [equivalence-partitioning]
inputs: [Business rules with limits, Data inputs with formats, Acceptance criteria]
tools: [pytest, playwright]
standards: ["ISTQB Foundation Level (boundary value analysis)", "ISO/IEC/IEEE 29119-4 (boundary value analysis technique)"]
evaluation:
  - stage: test-case-generation
    input: "Password must be at least 8 and at most 64 characters. Quantity between 1 and 10."
  - stage: test-scenario-design
    input: "Orders over 100 USD get free shipping. Maximum 5 coupons per account."
---

# Boundary Value Analysis

## Purpose
Defects cluster at the edges of ranges: off-by-one comparisons, wrong inclusive or exclusive bounds, truncation and overflow. Boundary values find them with few tests.

## When to use
Use whenever an input or rule has an ordered range: numbers, lengths, dates, times, counts, sizes, money amounts or list sizes.

## Inputs
Business rules and data inputs with their limits, and the acceptance criteria.

## Method
1. List every ordered input and rule with its limits, units and whether each bound is inclusive.
2. Take the equivalence partitions for each input (valid range, below, above).
3. Two-value BVA: for each boundary, test the boundary and its closest neighbour in the adjacent partition (for "8 to 64 characters": 7, 8, 64, 65).
4. Three-value BVA for high-risk rules: also the value just inside (7, 8, 9 and 63, 64, 65).
5. Choose the step size from the data type: 1 for integers and characters, 0.01 for currency, 1 day or 1 second for dates and times.
6. Add type limits where relevant: zero, negative, empty, maximum integer, very long strings.
7. Write the expected result for each value from the rule, never from the implementation.

## Techniques
- Two-value and three-value boundary analysis.
- Boundaries on outputs as well as inputs (a total that crosses a discount threshold).
- Combine with equivalence partitioning so each partition is represented.

## Standards
ISTQB Foundation Level and ISO/IEC/IEEE 29119-4 define boundary value analysis with two-value and three-value variants and coverage measured as the share of boundary values tested.

## Tools
pytest parameterised tests for API or unit level, Playwright for form-level checks.

## Output
One test case or test data row per boundary value with the expected outcome, grouped under the rule it tests. Scenarios name the boundaries they cover.

## Quality checks
- Every limit in the rules has both of its boundary values tested.
- Inclusive and exclusive bounds are handled correctly.
- Step size matches the data type.
- Expected results come from the rule.

## Error handling
If a bound is not stated ("up to"), test both interpretations and record the question.

## Security
Very large values and lengths also probe for overflow and denial of service; keep them within a safe test environment.

## Limitations
BVA assumes ordered inputs; it does not apply to unordered sets such as country lists.

## Example
"Quantity between 1 and 10": values 0 (refused), 1 (accepted), 10 (accepted), 11 (refused). Three-value adds 2 and 9.

## Anti-patterns
- Testing only the middle of the range.
- Using the wrong step (testing 7.5 characters).
- Forgetting the upper bound because the lower one failed.
- Copying expected results from the current behaviour.
