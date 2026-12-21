---
name: OWASP API Security Testing
description: "Tests APIs against the OWASP API Security Top 10 (2023): object and function level authorisation, authentication, property exposure, resource consumption and unsafe consumption of APIs."
domain: security
category: API security
stages: [test-scenario-design, test-case-generation, test-case-review]
keywords: [bola, idor, authorisation, authorization, api, object, property, mass, assignment, resource, ssrf]
triggers: [api, endpoint, user id in the url, object id, tenant, mass assignment, another user's]
dependsOn: [rest-api-testing]
inputs: [Endpoint list, Object ownership rules, Roles, Rate limits]
tools: [requests, playwright, pytest, owasp-zap]
standards: ["OWASP API Security Top 10 (2023)", "OWASP ASVS 4.0 (V13 API)"]
evaluation:
  - stage: test-case-generation
    input: "GET /api/orders/{id} must not return another user's order; the object id in the url must be authorised for the tenant."
---

# OWASP API Security Testing

## Purpose
APIs expose object identifiers and data directly. The most damaging API flaws are authorisation flaws that no UI shows.

## When to use
Use for every API that returns or changes user or tenant data, and for public or partner APIs.

## Inputs
The endpoint list, ownership rules for each object, roles and rate limits.

## Method
1. API1 Broken object level authorisation: with user A's token request user B's object ids; expect 403 or 404.
2. API2 Broken authentication: expired, malformed and missing tokens; token reuse after logout where sessions exist.
3. API3 Broken object property level authorisation: responses do not expose hidden fields; requests cannot set protected fields (mass assignment such as role or price).
4. API4 Unrestricted resource consumption: page size caps, rate limits and payload limits.
5. API5 Broken function level authorisation: non-admin tokens cannot call admin endpoints.
6. API6 to API10: sensitive business flows protected from automation, SSRF on URL parameters, security misconfiguration, inventory of old versions, and safe handling of third-party API data.
7. Automate the authorisation matrix: every endpoint x role x ownership case.

## Techniques
- Authorisation matrix testing with two users and two tenants.
- Mass assignment probes with extra fields.
- Response field allow-listing.

## Standards
The OWASP API Security Top 10 (2023) defines the categories; ASVS chapter V13 gives verifiable API requirements.

## Tools
pytest with requests or Playwright APIRequestContext; OWASP ZAP API scan with an OpenAPI import when configured and authorised.

## Output
Test cases per endpoint and category with the two-user setup, the request and the expected refusal.

## Quality checks
- Every endpoint with an object id has a cross-user test.
- Every admin endpoint has a non-admin test.
- Mass assignment is tested on create and update.

## Error handling
If only one test user exists, record that object-level authorisation could not be tested.

## Security
Use dedicated test tenants and accounts; only test systems you are authorised to test.

## Limitations
Business logic abuse needs domain knowledge beyond the checklist.

## Example
PATCH /api/users/me with {"role": "admin"}: response ignores or refuses the field and the role is unchanged.

## Anti-patterns
- Testing authorisation with a single account.
- Trusting the UI to hide admin actions.
- Returning whole database rows and filtering in the client.
