---
name: Third-Party Integration Testing
description: Tests integrations with external providers (payments, email, maps, identity, shipping) using sandboxes and stubs, covering failures, webhooks, limits and provider changes.
domain: data
category: Integration
stages: [test-scenario-design, test-case-generation, failure-triage]
keywords: [provider, vendor, sandbox, stripe, payment, gateway, sms, email, oauth, webhook, external]
triggers: [payment gateway, stripe, paypal, sendgrid, twilio, google maps, oauth provider, shipping provider, third party]
dependsOn: [integration-testing]
inputs: [Provider and its sandbox, Integration points, Webhooks, Contract limits]
tools: [pytest, requests, playwright]
standards: ["Provider integration guides", "OWASP Top 10 A08 (data integrity) and A10 (SSRF)", "PCI DSS scope reduction concepts"]
evaluation:
  - stage: test-scenario-design
    input: "Checkout uses a payment gateway like Stripe; the provider sends a webhook when the payment succeeds or fails."
---

# Third-Party Integration Testing

## Purpose
External providers fail, change and rate limit you. Your product must handle every documented response, including the unhappy ones.

## When to use
Use for payments, email and SMS, identity providers, maps, shipping and any SaaS API the product depends on.

## Inputs
The provider and its sandbox, integration points, webhooks and contract limits.

## Method
1. Use the provider's sandbox and documented test values (for example test card numbers for decline, insufficient funds, authentication required).
2. Cover every documented outcome, not only success.
3. Webhooks: signature verification, duplicates, out-of-order delivery, delayed delivery, unknown event types.
4. Failures: provider timeout or 5xx leads to a safe state and a retry or clear user message.
5. Limits: rate limits and quotas handled with backoff.
6. Monitor for provider API version changes and deprecations.

## Techniques
- Sandbox test values.
- Webhook replay and tampering tests.
- Stubbed provider outages.

## Standards
Provider integration guides define test values and webhook behaviour; OWASP A08 covers integrity of data from external sources; using provider-hosted payment fields reduces PCI DSS scope.

## Tools
pytest with requests or Playwright; stub servers to simulate outages; never live provider accounts for automated tests.

## Output
Scenarios per provider outcome and webhook case; test cases name the sandbox value or stub behaviour used.

## Quality checks
- Each documented outcome has a test.
- Webhook signatures are verified with an invalid-signature test.
- Outages leave orders in a consistent state.

## Error handling
If no sandbox exists, use stubs and record the missing live verification as a risk.

## Security
Never use real cards or real customer contact details; keep provider secrets in environment variables.

## Limitations
Sandboxes do not reproduce every production behaviour; monitor production carefully after release.

## Example
Payment declined (test card for decline): order stays unpaid with a clear message; payment success webhook received twice: order marked paid once; webhook with a bad signature: rejected and logged.

## Anti-patterns
- Testing only the success card.
- Trusting webhook payloads without verifying signatures.
- Calling live provider APIs from CI.
