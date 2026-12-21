---
name: Database and Data Integrity Testing
description: "Verifies stored data after actions: values, constraints, referential integrity, transactions and rollback, concurrency, audit fields and soft deletion, using read-only SQL checks."
domain: data
category: Data testing
stages: [test-case-generation, test-scenario-design, failure-triage]
keywords: [database, sql, integrity, constraint, transaction, rollback, foreign, unique, concurrency, consistency, record]
triggers: [stored in the database, saved, transaction, rollback, foreign key, unique, duplicate records, data integrity, sql]
inputs: [Data model, Actions that write data, Business rules]
tools: [sql, pytest]
standards: ["ACID transaction properties", "ISO/IEC 25012 data quality model", "ISTQB database testing concepts"]
evaluation:
  - stage: test-case-generation
    input: "After payment the order is saved in a transaction; on failure everything must rollback with no duplicate records and data integrity kept."
---

# Database and Data Integrity Testing

## Purpose
The UI can look right while the data is wrong. Checking the stored result finds partial writes, missing constraints and silent corruption.

## When to use
Use for features that create, update or delete important records, multi-step writes, money and inventory, and concurrent editing.

## Inputs
The data model, the actions that write data and the business rules.

## Method
1. For each action, list the rows and fields that should change and those that must not.
2. Verify values, types, defaults, timestamps and audit fields (created by, updated at).
3. Constraints: unique, not null, foreign keys and checks refuse invalid data at the database level, not only in the app.
4. Transactions: inject a failure mid-operation and confirm full rollback (atomicity).
5. Concurrency: two simultaneous updates; no lost update, correct locking or version check.
6. Deletion: cascades and soft deletes behave as specified; no orphans.
7. Use read-only queries for verification; set up data through the application or fixtures.

## Techniques
- Before-and-after state comparison.
- Failure injection for rollback.
- Concurrent update tests.

## Standards
ACID properties define transaction correctness; ISO/IEC 25012 defines data quality characteristics (accuracy, completeness, consistency).

## Tools
SQL queries against a test database you own, run from pytest; the platform has no customer database connection by default.

## Output
Test cases include the verification query intent (not credentials), expected rows and fields, and the failure injected.

## Quality checks
- Each write action has a stored-state check.
- Rollback is tested for multi-step writes.
- Verification is read-only.

## Error handling
If database access is not available, verify through APIs that expose the stored state and record the gap.

## Security
Never run verification against production; no connection strings in test cases.

## Limitations
Database checks couple tests to the schema; keep them for important invariants.

## Example
Payment fails after the order row is written: transaction rolls back; no order row, no stock reservation, no payment record.

## Anti-patterns
- Trusting the success page as proof the data is right.
- Writing test data directly into tables the app owns, skipping its rules.
- Running checks against production.
