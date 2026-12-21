---
name: Load and Stress Test Scripting
description: Turns a workload model into maintainable k6 or JMeter scripts with realistic data, think time, correlation, checks and thresholds that fail the run automatically.
domain: performance
category: Performance engineering
stages: [test-case-generation, test-scenario-design]
keywords: [k6, jmeter, script, virtual, users, ramp, threshold, correlation, think, scenario, executor]
triggers: [k6, jmeter, virtual users, ramp up, load script, stress test, thresholds]
dependsOn: [performance-test-strategy]
inputs: [Workload model, Journeys and requests, Test data, Objectives]
tools: [k6, jmeter]
standards: ["ISTQB Performance Testing", "Grafana k6 thresholds and scenarios"]
evaluation:
  - stage: test-case-generation
    input: "Write a k6 load script with ramp up to 500 virtual users and thresholds for the stress test."
---

# Load and Stress Test Scripting

## Purpose
A load script is only valid if it behaves like real users and fails when objectives are missed. Otherwise it generates numbers, not answers.

## When to use
Use after the strategy is defined, to produce or review load and stress scripts.

## Inputs
The workload model, the journeys and their requests, test data and the objectives.

## Method
1. Model each journey as a function with named steps (group or transaction controller).
2. Parameterise data from files so users do not share one account or one product.
3. Correlate dynamic values (tokens, ids) from responses instead of hard-coding them.
4. Add think time and pacing that match the model.
5. Add checks on every response (status and a key field) so errors are counted, not hidden in timings.
6. Encode objectives as thresholds (for example http_req_duration p(95) < 2000 and http_req_failed rate < 0.01) so the run fails automatically.
7. Configure the ramp: warm-up, steady state, ramp-down; for stress, step increases until objectives break.

## Techniques
- Scenario executors (constant arrival rate, ramping VUs).
- Correlation and parameterisation.
- Threshold-based pass/fail.

## Standards
ISTQB Performance Testing covers scripting principles; k6 thresholds and JMeter assertions implement automatic pass criteria.

## Tools
Grafana k6 (JavaScript scripts) or Apache JMeter (test plans).

## Output
Test cases describe the script structure, data files, thresholds and ramp profile; scripts are provided as text, not executed unless the tool is available.

## Quality checks
- Every request has a check.
- Thresholds encode the objectives.
- No hard-coded session tokens.
- Data is varied across virtual users.

## Error handling
If the tool is not available on the platform, deliver the script and state that it has not been run.

## Security
Never point scripts at third-party services; stub them or exclude those calls.

## Limitations
Browser-level rendering time is not measured by protocol-level scripts.

## Example
k6 scenario "checkout": ramping-vus 0 to 500 over 5 min, hold 20 min; thresholds p95 < 2000 ms and failures < 1%; users read from a CSV of 1,000 test accounts.

## Anti-patterns
- One account for all virtual users.
- No checks, so errors look like fast responses.
- Hard-coded tokens that expire mid-test.
