---
name: Integration Testing
description: Tests the interfaces and data flows between components and services, including contract mismatches, error propagation, retries, timeouts and partial failures.
domain: functional
category: Integration
stages: [test-scenario-design, test-case-generation, failure-triage]
keywords: [integration, interface, service, contract, downstream, upstream, webhook, callback, retry, timeout, dependency]
triggers: [integrates with, webhook, callback, third party, external service, sends to, receives from, api call, sync]
inputs: [Components and interfaces, Data mapping, Error contracts]
tools: [pytest, requests, playwright]
standards: ["ISTQB integration testing (component and system integration)", "ISO/IEC/IEEE 29119-4"]
evaluation:
  - stage: test-scenario-design
    input: "The order service sends a webhook to the warehouse system and receives a callback when the item ships."
---

# Integration Testing

## Purpose
Components that work alone fail together: mismatched fields, units, encodings, timeouts and error handling. Integration tests target the seams.

## When to use
Use when a feature crosses service, system or team boundaries: APIs, webhooks, queues, file exchanges, third-party services.

## Inputs
The interfaces, the data mapping between them and their error contracts.

## Method
1. Map each interface: direction, protocol, payload, authentication and expected responses.
2. Test data mapping: each field arrives with the right name, type, unit, encoding and format.
3. Test error propagation: downstream errors, timeouts and invalid responses produce the documented behaviour upstream.
4. Test resilience: retries are idempotent, duplicates are handled, partial failures leave consistent data.
5. Use stubs or sandboxes for third parties; test against the real service in a staging check.
6. Verify observability: correlation IDs and logs allow tracing a request across services.

## Techniques
- Interface and data mapping tests.
- Fault injection (timeouts, 500s, malformed responses).
- Idempotency and duplicate delivery tests.

## Standards
ISTQB distinguishes component integration and system integration testing; both focus on interfaces and interactions.

## Tools
pytest with requests or Playwright APIRequestContext for API calls; stub servers for downstream services.

## Output
Integration scenarios per interface and failure mode; test cases name the stub behaviour and expected upstream result.

## Quality checks
- Each interface has success, error and timeout tests.
- Retries are proven idempotent.
- Field mapping is checked field by field for critical data.

## Error handling
When a third-party sandbox is unavailable, keep the stub tests and record the missing end-to-end check as a risk.

## Security
Check authentication between services and that secrets never appear in payloads or logs.

## Limitations
Stubs only behave as you programmed them; contract tests and staging checks close the gap.

## Example
Webhook to warehouse: delivered once with correct SKU and quantity; warehouse returns 500, the order service retries without duplicating the shipment; callback with unknown order id is rejected and logged.

## Anti-patterns
- Only testing integrations through the UI.
- Assuming the third party never times out.
- Retrying non-idempotent calls blindly.
