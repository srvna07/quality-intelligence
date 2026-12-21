---
name: Pairwise Testing
description: Reduces large combinations of independent parameters (browsers, devices, settings, options) to a set where every pair of values appears at least once.
domain: test-design
category: Combinatorial techniques
stages: [test-scenario-design, test-case-generation, coverage-analysis]
keywords: [pairwise, combinatorial, combinations, configurations, parameters, allpairs, orthogonal]
triggers: [combinations, configurations, all browsers, each option, configuration matrix, operating systems]
inputs: [Parameters and their values, Constraints between values]
tools: [pytest]
standards: ["ISTQB Advanced Test Analyst (combinatorial testing)", "ISO/IEC/IEEE 29119-4 (combinatorial test design)"]
evaluation:
  - stage: test-scenario-design
    input: "The export supports 3 file formats, 4 browsers, 2 languages and 3 date range options in all combinations."
---

# Pairwise Testing

## Purpose
Most configuration defects are caused by one value or an interaction of two. Covering every pair keeps confidence high while cutting the number of tests dramatically.

## When to use
Use when three or more independent parameters each have several values and full combinations are too many to run: settings pages, configuration matrices, browser and device lists.

## Inputs
The parameters, their values and any constraints (values that cannot be combined).

## Method
1. List parameters and values; group equivalent values first to keep the lists short.
2. Record constraints (for example Safari only on macOS).
3. Generate a pairwise set, by tool or by hand with an orthogonal array for small cases.
4. Check every valid pair appears at least once and no row breaks a constraint.
5. Add explicit tests for known risky combinations and for single values with high risk.
6. Keep the generated table with the test cases so it can be regenerated when values change.

## Techniques
- All-pairs (2-way) combinatorial coverage.
- Constraint handling.
- Higher-strength (3-way) coverage for safety- or money-critical parameters.

## Standards
ISO/IEC/IEEE 29119-4 and ISTQB Advanced Test Analyst describe combinatorial techniques including pairwise.

## Tools
A pairwise generator (for example the allpairspy Python package) or pytest parameterisation fed by the generated table.

## Output
A table of rows (one per test) listing parameter values; test cases referencing the rows; the count of full combinations versus pairwise rows.

## Quality checks
- Every valid pair is covered.
- No row violates a constraint.
- Risky specific combinations are added explicitly.

## Error handling
If parameters are not independent, model the dependency as a constraint or switch to decision tables.

## Security
Pairwise is not a substitute for security testing of each input.

## Limitations
Defects needing three or more specific values together can be missed at 2-way strength.

## Example
3 formats x 4 browsers x 2 languages x 3 ranges = 72 combinations; pairwise covers all pairs in about 12 rows.

## Anti-patterns
- Using pairwise for dependent business rules.
- Generating tables once and never updating them.
- Dropping a risky combination because the generator did not pick it.
