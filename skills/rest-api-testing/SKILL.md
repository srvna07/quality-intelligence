---
name: REST API Testing
description: Tests REST endpoints for correct methods, status codes, headers, request validation, response bodies, pagination, idempotency and error formats, with automated checks.
domain: api
category: API testing
stages: [test-scenario-design, test-case-generation, test-case-review, failure-triage]
keywords: [api, rest, endpoint, http, status, json, request, response, header, pagination, idempotent]
triggers: [api, endpoint, rest, status code, json, http, get, post, put, patch, delete request, response body]
dependsOn: [negative-testing]
inputs: [Endpoint list or OpenAPI document, Authentication method, Business rules]
tools: [playwright, requests, pytest, newman]
standards: ["RFC 9110 HTTP semantics", "OpenAPI Specification 3.x", "OWASP API Security Top 10 (2023)", "ISTQB API testing"]
evaluation:
  - stage: test-case-generation
    input: "The POST /orders endpoint returns 201 with the order JSON; GET /orders supports pagination; invalid payloads return 400."
  - stage: test-scenario-design
    input: "Checkout calls the payment API endpoint and stores the response status code."
---

# REST API Testing

## Purpose
APIs carry the business logic every client relies on. Testing them directly is faster and more precise than through the UI, and catches contract and validation defects early.

## When to use
Use whenever a feature exposes or calls HTTP endpoints, or the requirement mentions an API, status codes or JSON.

## Inputs
The endpoint list or OpenAPI document, the authentication method and the business rules behind each endpoint.

## Method
1. For each endpoint list method, path, parameters, request schema, success status and error statuses.
2. Positive tests: valid request returns the documented status (200, 201, 204), headers (Content-Type, Location for created resources) and body fields with correct types and values.
3. Validation tests: missing required fields, wrong types, out-of-range values and unknown fields return 400 or 422 with a useful error body, and nothing is stored.
4. Method semantics: GET has no side effects; PUT and DELETE are idempotent; POST retries with an idempotency key do not create duplicates when supported.
5. Collections: pagination limits, ordering, filtering, empty results and the last page.
6. Auth: no token gives 401, insufficient rights give 403, another tenant's resource gives 404 or 403 without leaking existence.
7. Check the error format is consistent and never exposes stack traces or internal details.

## Techniques
- Equivalence partitions and boundaries per field.
- Status code matrix per endpoint.
- Idempotency and retry testing.

## Standards
RFC 9110 defines method semantics and status codes; the OpenAPI document is the contract; the OWASP API Security Top 10 (2023) informs the authorisation checks.

## Tools
Playwright APIRequestContext or Python requests with pytest; Newman to run existing Postman collections in CI.

## Output
Test cases list method, path, headers, body, expected status and expected body fields; scenarios group endpoints by business operation.

## Quality checks
- Each endpoint has success, validation and authorisation tests.
- Assertions check fields and types, not just the status code.
- Validation failures confirm nothing was stored.
- Error bodies are checked for leaked internals.

## Error handling
If the OpenAPI document and behaviour differ, report it as a contract defect and say which source the test follows.

## Security
Never put real tokens in test cases; use environment variables and test accounts.

## Limitations
API tests do not prove the UI uses the API correctly; keep a few end-to-end checks.

## Example
POST /orders with a valid body returns 201 and a Location header; the same body without "items" returns 400 with a field error; GET /orders/{id} of another customer returns 404.

## Anti-patterns
- Asserting only "status is 200".
- Tests that depend on records created by earlier tests.
- Ignoring response headers.
