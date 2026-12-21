---
name: Performance Test Strategy
description: Defines performance objectives, workload models and the right test types (load, stress, spike, endurance, scalability, capacity) with measurable pass criteria.
domain: performance
category: Performance engineering
stages: [requirement-analysis, test-scenario-design, coverage-analysis]
keywords: [performance, load, stress, spike, endurance, soak, scalability, capacity, workload, throughput, latency, concurrent]
triggers: [concurrent users, response time, peak traffic, black friday, load test, scalability, requests per second, sla, throughput]
inputs: [Performance requirements, Traffic data or forecasts, Architecture, Environments]
tools: [k6, jmeter]
standards: ["ISO/IEC 25010 performance efficiency", "ISTQB Performance Testing", "Google SRE service level objectives"]
evaluation:
  - stage: test-scenario-design
    input: "The checkout must handle peak traffic of 2,000 concurrent users on black friday with response time under 2 seconds."
---

# Performance Test Strategy

## Purpose
Performance problems are design problems found late. A strategy fixes the objectives, the workload and the tests early, so results mean something.

## When to use
Use when a requirement states speed or volume targets, for high-traffic features, before peak events and after architectural changes.

## Inputs
Performance requirements, traffic data or forecasts, the architecture and available environments.

## Method
1. Objectives: set service level objectives as percentiles with conditions (p95 under 2 s at 2,000 concurrent users, error rate under 1%).
2. Workload model: user journeys and their mix, arrival rate or concurrency, think time, data volumes, ramp profile.
3. Choose test types: load (expected peak), stress (beyond peak to breaking point), spike (sudden surge), endurance or soak (hours at normal load for leaks), scalability (add resources, measure gain), capacity (maximum within objectives).
4. Environment: production-like sizing and data, or state how results will be scaled.
5. Monitoring: client metrics plus server CPU, memory, database, queues, garbage collection.
6. Pass criteria and a baseline for comparison.

## Techniques
- Workload modelling from analytics.
- Open (arrival rate) versus closed (fixed users) models.
- Percentile-based objectives.

## Standards
ISO/IEC 25010 defines time behaviour, resource utilisation and capacity; ISTQB Performance Testing describes test types and workload modelling; SRE practice frames objectives as SLOs.

## Tools
Grafana k6 or Apache JMeter for load generation.

## Output
Scenarios for each test type with workload, duration, objective and monitoring; analysis records measurable targets and missing ones as questions.

## Quality checks
- Objectives use percentiles, not averages.
- The workload model is justified by data or stated assumptions.
- Each test type has a pass criterion.

## Error handling
Without traffic data, derive a model from business forecasts and label it as an assumption.

## Security
Load tests run only against environments you own and have approval to load.

## Limitations
Results from smaller environments do not scale linearly; state the risk.

## Example
Black Friday checkout: load at 2,000 concurrent users for 30 min (p95 < 2 s, errors < 1%); spike from 200 to 3,000 in 1 min; soak at 800 for 4 h watching memory.

## Anti-patterns
- One test run with no objective.
- Load testing production without approval.
- Ignoring think time and creating impossible load.
