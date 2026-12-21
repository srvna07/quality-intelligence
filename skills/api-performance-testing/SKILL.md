---
name: API Performance Testing
description: Measures endpoint latency percentiles, throughput and error rates under load, including payload sizes, pagination, caching and database-heavy queries.
domain: performance
category: Performance engineering
stages: [test-scenario-design, test-case-generation]
keywords: [api, latency, percentile, throughput, endpoint, payload, cache, pagination, query, slow]
triggers: [api response time, slow endpoint, latency, requests per second, p95, p99, throughput]
dependsOn: [performance-test-strategy]
inputs: [Endpoints and expected traffic, Objectives, Data volumes]
tools: [k6, jmeter, playwright]
standards: ["ISO/IEC 25010 time behaviour", "ISTQB Performance Testing"]
evaluation:
  - stage: test-scenario-design
    input: "The search API latency p95 must stay under 300 ms at 200 requests per second with 1 million products."
---

# API Performance Testing

## Purpose
Most user-facing slowness starts in an API. Testing endpoints directly finds slow queries, missing indexes and payload bloat early and cheaply.

## When to use
Use for high-traffic or data-heavy endpoints, search, listing and reporting APIs, and after query or schema changes.

## Inputs
Endpoints with expected traffic, objectives and production-like data volumes.

## Method
1. Baseline: single-user latency per endpoint with realistic data size.
2. Load: target arrival rate, measure p50, p95, p99, throughput and error rate.
3. Vary payloads and parameters: large pages, deep pagination, wide filters, cold versus warm cache.
4. Watch server-side signals: database query time, connection pool usage, CPU.
5. Compare against the previous build to catch regressions.

## Techniques
- Open-model load with constant arrival rate.
- Percentile analysis.
- Cold and warm cache comparison.

## Standards
ISO/IEC 25010 time behaviour and capacity; ISTQB Performance Testing.

## Tools
Grafana k6 or JMeter for load; Playwright APIRequestContext for quick single-user timing checks.

## Output
Scenarios per endpoint with traffic, data size and objectives; test cases with thresholds and the parameters to vary.

## Quality checks
- Data volume matches production scale or the gap is stated.
- Results use percentiles.
- Each regression is compared against a baseline.

## Error handling
If production-like data cannot be created, note the risk that indexes behave differently at scale.

## Security
Use test tokens with minimal rights; do not load test with admin accounts.

## Limitations
Network distance between load generator and server affects numbers; keep it constant.

## Example
GET /search?q=mug: p95 120 ms at 50 rps, 800 ms at 200 rps; database time dominates; deep page 500 takes 3 s, so recommend cursor pagination.

## Anti-patterns
- Testing with 10 rows in the database.
- Reporting averages only.
- Comparing runs from different environments.
