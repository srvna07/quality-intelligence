---
name: API Negative and Resilience Testing
description: Attacks API inputs and conditions with malformed payloads, wrong types, oversized bodies, missing headers, rate limits and dependency failures, expecting safe, documented errors.
domain: api
category: API testing
stages: [test-case-generation, test-scenario-design, test-case-review]
keywords: [malformed, invalid, payload, oversized, rate, throttling, timeout, retry, resilience, error]
triggers: [rate limit, malformed, invalid payload, 429, timeout, retry, 500 error, too many requests]
dependsOn: [rest-api-testing]
inputs: [Endpoint contracts, Limits, Dependency list]
tools: [pytest, requests, playwright]
standards: ["RFC 9110 status codes", "OWASP API Security Top 10 (2023) API4 unrestricted resource consumption"]
evaluation:
  - stage: test-case-generation
    input: "The endpoint returns 429 too many requests above the rate limit and handles malformed JSON payloads and timeouts from the inventory service."
---

# API Negative and Resilience Testing

## Purpose
Real clients send broken requests and real dependencies fail. The API must refuse bad input clearly and degrade safely.

## When to use
Use for public and partner APIs, endpoints that change data, and any endpoint with limits or external dependencies.

## Inputs
Endpoint contracts, documented limits (size, rate) and the dependency list.

## Method
1. Malformed bodies: invalid JSON, wrong content type, empty body, extra nesting; expect 400 or 415, no 500.
2. Type and value attacks per field: wrong types, nulls, very long strings, negative numbers, unexpected enums.
3. Size limits: oversized body returns 413; large arrays are capped.
4. Missing or invalid headers: content type, auth, idempotency keys.
5. Rate limits: exceeding them returns 429 with Retry-After when documented.
6. Dependency failures (stubbed): timeouts and 5xx from downstream give a clean 502, 503 or 504 and no partial writes.

## Techniques
- Fault injection with stubs.
- Field-level fuzzing with a small, deterministic value set.
- Status code expectations per failure class.

## Standards
RFC 9110 defines the status codes; OWASP API4:2023 covers resource consumption limits.

## Tools
pytest with requests or Playwright APIRequestContext; stub servers for dependency failures.

## Output
Negative test cases naming the fault, the expected status and that no data changed.

## Quality checks
- No negative test accepts a 500 as correct.
- Each limit has a test just over it.
- Dependency failures leave no partial data.

## Error handling
If limits are undocumented, measure carefully in a test environment and record them as questions.

## Security
Rate-limit and size tests run only against test environments and never against third parties.

## Limitations
A fixed value set is not full fuzzing; dedicated fuzzers find more.

## Example
POST /orders with body "{" returns 400 with a JSON error; 101 requests in a minute against a limit of 100 return 429; inventory timeout returns 503 and no order is created.

## Anti-patterns
- Accepting 500 errors for bad input.
- Load testing someone else's API to find their rate limit.
- Asserting on error message wording that changes every release instead of codes.
