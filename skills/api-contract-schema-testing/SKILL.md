---
name: API Contract and Schema Testing
description: Verifies requests and responses against the published contract (OpenAPI or JSON Schema) and consumer expectations, catching breaking changes before release.
domain: api
category: Contract testing
stages: [test-scenario-design, test-case-generation, test-case-review]
keywords: [contract, schema, openapi, swagger, consumer, provider, breaking, compatibility, versioning]
triggers: [openapi, swagger, json schema, contract, breaking change, api version, consumer]
inputs: [OpenAPI or JSON Schema, Consumer usage, Change description]
tools: [pytest, requests, playwright]
standards: ["OpenAPI Specification 3.x", "JSON Schema", "Consumer-driven contract testing practice"]
evaluation:
  - stage: test-case-generation
    input: "Validate every response against the OpenAPI json schema and catch breaking changes for consumers of the v2 API version."
---

# API Contract and Schema Testing

## Purpose
Clients break when a field is renamed, a type changes or a required field appears. Contract tests catch these before consumers do.

## When to use
Use when an API is consumed by other teams or apps, has a published OpenAPI document, or is changing between versions.

## Inputs
The OpenAPI or JSON Schema document, how consumers use it and the change being made.

## Method
1. Validate every response in the functional tests against the schema (types, required fields, enums, formats).
2. Validate requests the client sends against the schema too.
3. Compare the old and new contract: removed fields, new required request fields, narrowed enums and type changes are breaking.
4. For important consumers, record the fields they rely on and test that the provider still returns them (consumer-driven contracts).
5. Check versioning rules: breaking changes only in a new version; deprecations announced in headers or docs.

## Techniques
- Schema validation on every response.
- Contract diff for breaking change detection.
- Consumer-driven contract tests.

## Standards
OpenAPI 3.x and JSON Schema define the contract; consumer-driven contracts are an established industry practice for service boundaries.

## Tools
pytest with a JSON Schema validator (for example the jsonschema package) or openapi-core; requests or Playwright to call the API.

## Output
Test cases that validate schemas per endpoint, and a list of breaking changes with the consumers affected.

## Quality checks
- Every endpoint response is schema-validated in at least one test.
- Breaking changes are listed with the affected consumers.
- Optional fields are tested both present and absent.

## Error handling
If the contract is missing or stale, say so: tests validate against observed behaviour only with a warning.

## Security
Schemas should not expose internal fields (ids of other tenants, internal flags); flag them.

## Limitations
Schema validity does not mean the values are correct; keep functional assertions.

## Example
v2 makes "phone" required in POST /customers: breaking for the mobile app, which never sends it. Release as v3 or keep optional.

## Anti-patterns
- Generating the contract from the code and testing the code against it.
- Ignoring enum narrowing as a breaking change.
- Validating only status codes.
