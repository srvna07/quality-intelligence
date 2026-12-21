---
name: Equivalence Partitioning
description: Splits each input and output into classes the system should treat the same way, valid and invalid, so one representative value covers each class.
domain: test-design
category: Specification-based techniques
stages: [test-scenario-design, test-case-generation, test-case-review]
keywords: [partition, equivalence, class, valid, invalid, category, format, type, representative]
triggers: [valid, invalid, format, accepted values, allowed values, must be one of, type of]
inputs: [Data inputs with constraints, Business rules]
tools: [pytest]
standards: ["ISTQB Foundation Level (equivalence partitioning)", "ISO/IEC/IEEE 29119-4"]
evaluation:
  - stage: test-case-generation
    input: "Country must be one of the allowed values. Email must be in a valid format; invalid formats are refused."
---

# Equivalence Partitioning

## Purpose
Cover all the ways an input can behave with the fewest tests, by choosing one value from each class of equivalent behaviour.

## When to use
Use for every input with constraints: types, formats, allowed values, ranges and states. It is the base for boundary value analysis.

## Inputs
Data inputs with their constraints and the business rules that use them.

## Method
1. For each input, list valid partitions (each distinct accepted behaviour) and invalid partitions (each distinct reason to refuse).
2. Split a partition further if the rules treat part of it differently (for example domestic and international addresses).
3. Pick one representative value per partition, avoiding boundaries (those belong to BVA).
4. Cover each valid partition, combining several valid partitions per test where safe.
5. Test each invalid partition in its own test so one failure does not hide another.
6. Partition outputs too (discount applied, not applied, capped).

## Techniques
- Valid and invalid partitions per input.
- One invalid partition per test.
- Output partitioning.

## Standards
ISTQB and ISO/IEC/IEEE 29119-4 define equivalence partitioning and coverage as the share of partitions exercised.

## Tools
pytest parameterised tests; data tables in test cases.

## Output
A partition list per input with representative values, and test cases covering each partition once.

## Quality checks
- Each invalid partition has its own test.
- Partitions do not overlap.
- Every partition has a representative value and an expected result.

## Error handling
When the valid set is unclear (for example "valid email"), state the interpretation used and ask.

## Security
Treat malicious inputs (scripts, SQL fragments) as their own invalid partitions for text fields.

## Limitations
Partitions rely on the specification; hidden implementation differences can split a partition.

## Example
Email field: valid (standard address), invalid (missing @), invalid (missing domain), invalid (empty), invalid (over length). Five tests, invalid ones separate.

## Anti-patterns
- Combining two invalid values in one test.
- Choosing boundary values as representatives and calling it partitioning.
- Partitioning only inputs and ignoring outputs.
