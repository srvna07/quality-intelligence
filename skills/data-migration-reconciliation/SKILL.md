---
name: Data Migration and Reconciliation Testing
description: Tests data migrations with counts, checksums, field-level sampling, transformation rules, rejected records and reconciliation reports, including rollback and rerun.
domain: data
category: Data testing
stages: [test-scenario-design, test-case-generation, coverage-analysis]
keywords: [migration, reconciliation, mapping, transformation, legacy, checksum, record, count, cutover]
triggers: [migrate, migration, legacy system, cutover, reconcile, data mapping, import existing]
inputs: [Source and target schemas, Mapping and transformation rules, Data volumes]
tools: [sql, pytest]
standards: ["ISO/IEC 25012 data quality", "ISTQB data migration testing concepts"]
evaluation:
  - stage: test-scenario-design
    input: "We migrate customers from the legacy system during cutover and must reconcile record counts and data mapping."
---

# Data Migration and Reconciliation Testing

## Purpose
Migrations move years of data in one step. Errors are silent until customers see them. Reconciliation proves nothing was lost, duplicated or corrupted.

## When to use
Use for system replacements, schema changes with data transformation, imports and cutovers.

## Inputs
Source and target schemas, mapping and transformation rules, data volumes.

## Method
1. Count reconciliation: source records equal target records plus rejected records, per entity.
2. Checksums or aggregates on key fields (sum of balances, count by status).
3. Field-level sampling: random plus targeted samples (edge values, nulls, special characters, oldest and newest records) compared field by field.
4. Transformation rules: each rule tested with specific records.
5. Rejected records: each has a reason and a remediation path.
6. Rerun and rollback: running twice does not duplicate; rollback restores the source state.
7. Business checks after migration: key journeys work on migrated data.

## Techniques
- Count and aggregate reconciliation.
- Stratified sampling.
- Idempotent rerun testing.

## Standards
ISO/IEC 25012 data quality characteristics guide the checks (accuracy, completeness, consistency).

## Tools
SQL reconciliation queries against test copies; pytest to compare samples.

## Output
Scenarios for reconciliation, transformation, rejection and rerun; test cases with expected counts and sample checks.

## Quality checks
- Counts balance including rejected records.
- Every transformation rule has a test record.
- Rerun is idempotent.

## Error handling
If source data quality is poor, report it separately from migration defects.

## Security
Use masked copies of production data with approval; never move real personal data to unsecured test systems.

## Limitations
Sampling can miss rare defects; aggregates help catch them.

## Example
120,450 source customers = 120,431 migrated + 19 rejected (invalid email); sum of balances equal to the cent; 500 sampled records match field by field.

## Anti-patterns
- Checking counts only.
- Ignoring rejected records.
- Testing migration once, not the rerun.
