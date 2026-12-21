---
name: ETL, Data Pipeline and Reporting Validation
description: Tests extract-transform-load jobs and data pipelines for completeness, transformation correctness, late and duplicate data, schema drift, and verifies reports and dashboards against source data.
domain: data
category: Data testing
stages: [test-scenario-design, test-case-generation, quality-insights]
keywords: [etl, pipeline, warehouse, report, dashboard, aggregation, batch, transformation, schema, drift]
triggers: [etl, data pipeline, data warehouse, nightly job, report totals, dashboard figures, batch job]
inputs: [Pipeline stages, Transformation rules, Report definitions]
tools: [sql, pytest]
standards: ["ISO/IEC 25012 data quality", "Data quality dimensions (completeness, accuracy, timeliness, uniqueness)"]
evaluation:
  - stage: test-scenario-design
    input: "The nightly ETL job loads sales into the data warehouse and the dashboard figures must match the report totals."
---

# ETL, Data Pipeline and Reporting Validation

## Purpose
Business decisions are made from reports. A pipeline that drops, duplicates or mis-aggregates rows produces confident, wrong numbers.

## When to use
Use for batch and streaming pipelines, data warehouses and any report or dashboard used for decisions.

## Inputs
Pipeline stages, transformation rules and report definitions.

## Method
1. Completeness: rows in equal rows out plus filtered rows, per stage.
2. Transformation: test each rule with crafted input rows, including nulls and edge values.
3. Uniqueness and deduplication: replayed or late-arriving data does not double count.
4. Timeliness: the job finishes within its window; late data is handled as specified.
5. Schema drift: a new or renamed source column is detected, not silently dropped.
6. Reports: recompute key figures independently from source data and compare; check filters, time zones and period boundaries.

## Techniques
- Stage-by-stage reconciliation.
- Golden datasets with known expected outputs.
- Independent recomputation of report figures.

## Standards
Data quality dimensions from ISO/IEC 25012 and common practice: completeness, accuracy, consistency, timeliness, uniqueness.

## Tools
SQL and pytest against test datasets.

## Output
Scenarios per stage and report; test cases with golden input data and expected outputs.

## Quality checks
- Each transformation has a golden-data test.
- Report figures are recomputed independently.
- Time zone and period boundaries are tested.

## Error handling
If the source is not accessible, test with exported samples and state the limitation.

## Security
Reports with personal data respect access rights; test with a restricted user.

## Limitations
Golden datasets need maintenance as rules change.

## Example
Sales on the last day of the month at 23:30 local time appear in that month in the dashboard, not the next (time zone conversion).

## Anti-patterns
- Comparing a report with itself.
- Only testing with clean data.
- Ignoring reruns that double count.
