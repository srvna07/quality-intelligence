---
name: OWASP Web Application Security Testing
description: Designs security test coverage for web features using the OWASP Top 10 and the OWASP Web Security Testing Guide, within safe, authorised boundaries.
domain: security
category: Application security
stages: [requirement-analysis, test-scenario-design, test-case-generation, test-case-review]
keywords: [security, owasp, vulnerability, injection, misconfiguration, exposure, attacker, threat, secure]
triggers: [security, owasp, personal data, password, payment, login, admin, sensitive data, upload]
dependsOn: [authorization-access-control-testing]
inputs: [Feature description, Data handled, Roles, Architecture]
tools: [owasp-zap, playwright, requests]
standards: ["OWASP Top 10 (2021, updated 2025)", "OWASP Web Security Testing Guide (WSTG)", "OWASP ASVS 4.0"]
evaluation:
  - stage: test-scenario-design
    input: "The admin page shows sensitive data and lets users upload files; plan security scenarios using OWASP."
---

# OWASP Web Application Security Testing

## Purpose
Give every web feature a security baseline: the most common and damaging weakness classes are considered and tested, not left to a yearly penetration test.

## When to use
Use for features that handle personal or payment data, authentication, administration, uploads, or any input that reaches a database or another user's browser.

## Inputs
The feature description, the data it handles, the roles and the architecture.

## Method
1. Threat model the feature briefly: assets, entry points, trust boundaries, attacker goals.
2. Walk the OWASP Top 10 categories that apply: broken access control, cryptographic failures, injection, insecure design, security misconfiguration, vulnerable components, identification and authentication failures, software and data integrity failures, logging and monitoring failures, server-side request forgery.
3. For each applicable category, write one or more concrete test scenarios using the matching WSTG test identifiers where possible.
4. Use ASVS requirements as expected results (for example, session tokens are invalidated on logout).
5. Separate manual verification from automated scanning (OWASP ZAP baseline scan) and say which is which.
6. Rate findings by impact and likelihood; report exploitable issues as high priority defects.

## Techniques
- Lightweight threat modelling (STRIDE).
- Category walk-through with WSTG test cases.
- ASVS-based expected results.

## Standards
The OWASP Top 10 lists the most critical web application risk categories; the WSTG describes how to test each; ASVS defines verifiable security requirements.

## Tools
OWASP ZAP for automated scanning when configured and authorised; Playwright and requests for targeted checks.

## Output
Security scenarios with the OWASP category and WSTG reference, expected secure behaviour from ASVS, and the tool or manual method.

## Quality checks
- Each applicable Top 10 category has a scenario or a stated reason it does not apply.
- Expected results are specific security behaviours.
- Automated scans are labelled as not executed unless the scanner is available and authorised.

## Error handling
If the scanner is not configured or not authorised, deliver the plan and say no scan was run.

## Security
Only test environments you own and are authorised to test. Production and third-party systems are out of scope. Use non-destructive checks; no denial-of-service or data destruction.

## Limitations
Scenario coverage is not a penetration test; high-risk systems still need specialist testing.

## Example
Admin export page: access control (viewer cannot reach the export URL), injection in the filter field, sensitive data not cached (Cache-Control: no-store), audit log entry for each export.

## Anti-patterns
- Treating a clean automated scan as proof of security.
- Testing systems without written authorisation.
- Listing all ten categories without concrete tests.
