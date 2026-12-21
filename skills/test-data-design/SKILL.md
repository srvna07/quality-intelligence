---
name: Test Data Design
description: Designs the minimal, synthetic, reproducible data each test needs, covering partitions, boundaries and states, without production personal data.
domain: test-design
category: Test data
stages: [test-case-generation, test-scenario-design, playwright-python-script]
keywords: [data, fixture, seed, synthetic, dataset, masking, factory, accounts, records]
triggers: [test data, sample data, accounts, records, existing customer, seed data, fixture]
inputs: [Data inputs and constraints, States needed, Privacy constraints]
tools: [pytest, sql]
standards: ["ISTQB test data management", "GDPR data minimisation principle", "ISO/IEC/IEEE 29119-3"]
evaluation:
  - stage: test-case-generation
    input: "Tests need an existing customer with three past orders and a seed dataset of 500 products."
---

# Test Data Design

## Purpose
Tests are only as good as their data. Specific, reproducible data makes failures repeatable; synthetic data keeps personal information out of test systems.

## When to use
Use whenever test cases need records in a specific state, many records, or personal-looking data.

## Inputs
Data inputs with constraints, the states each test needs, and privacy rules.

## Method
1. For each test, list the data it needs: entities, states, relationships, volumes.
2. Choose values that hit the partition or boundary the test targets, and say so.
3. Prefer creating data in the test (factories, API setup) over shared fixtures, so tests are independent.
4. Use synthetic values: reserved domains such as example.com, test card numbers from the payment provider, generated names.
5. Plan clean-up or isolation (unique prefixes, per-test accounts).
6. For volume tests, describe generation rules rather than listing rows.

## Techniques
- Data per technique (partitions, boundaries, states).
- Factories and builders.
- Synthetic data and masking.

## Standards
Data minimisation (GDPR) means using only the data a test needs, and never real personal data without a lawful basis. ISTQB and 29119-3 cover test data as part of test documentation.

## Tools
pytest fixtures and factories; API setup calls; SQL seed scripts for databases you own.

## Output
Test cases list their test data explicitly with values and the reason for each value.

## Quality checks
- Each value maps to a technique target.
- No real personal or payment data appears.
- Tests do not depend on data created by other tests.

## Error handling
If a needed state cannot be created through the product, note the setup method needed (API, seed) as a testability gap.

## Security
Use only test card numbers and reserved email domains; never copy production records.

## Limitations
Synthetic data can miss quirks of real data; complement with masked production-like datasets where approved.

## Example
"Customer with three past orders": create via API with emails like buyer+orders3@example.com, orders dated last month, one refunded.

## Anti-patterns
- Shared accounts that tests modify.
- Real customer emails in fixtures.
- Data described as "valid user" without values.
