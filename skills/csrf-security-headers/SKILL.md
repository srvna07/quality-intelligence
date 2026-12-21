---
name: CSRF, Security Headers and Configuration Review
description: Checks cross-site request forgery protection, security response headers, cookie attributes, CORS, TLS and error handling configuration for web applications.
domain: security
category: Security configuration
stages: [test-case-generation, test-scenario-design, test-case-review]
keywords: [csrf, headers, csp, hsts, cors, cookie, samesite, configuration, tls, clickjacking]
triggers: [csrf, content security policy, cors, security headers, samesite, clickjacking, cookie]
inputs: [Endpoints that change state, Response headers, Cookie and CORS configuration]
tools: [owasp-zap, playwright, requests]
standards: ["OWASP Secure Headers Project", "OWASP CSRF Prevention Cheat Sheet", "OWASP ASVS V14 configuration"]
evaluation:
  - stage: test-case-generation
    input: "Check security headers like content security policy and CORS, and CSRF protection on state changing forms with samesite cookies."
---

# CSRF, Security Headers and Configuration Review

## Purpose
Many attacks are prevented by configuration: headers, cookie flags, CORS and CSRF tokens. They are cheap to verify and easy to regress.

## When to use
Use for web apps with cookie sessions, forms that change state, public pages and cross-origin APIs.

## Inputs
State-changing endpoints, response headers, cookie and CORS configuration.

## Method
1. CSRF: state-changing requests need a token or SameSite cookies plus origin checks; a request from another origin without the token is refused.
2. Headers on HTML responses: Content-Security-Policy, Strict-Transport-Security, X-Content-Type-Options: nosniff, frame-ancestors or X-Frame-Options, Referrer-Policy.
3. Cookies: Secure, HttpOnly for session cookies, SameSite set appropriately.
4. CORS: no wildcard with credentials; allowed origins are an explicit list.
5. Errors: no stack traces, versions or internal paths in responses.
6. TLS: HTTPS only, HTTP redirects to HTTPS.

## Techniques
- Header checklist per response type.
- Cross-origin request tests.
- Configuration drift checks in CI.

## Standards
OWASP Secure Headers Project and CSRF Prevention Cheat Sheet; ASVS V14 configuration requirements.

## Tools
Playwright or requests to inspect headers and send cross-origin requests; OWASP ZAP passive scan when configured and authorised.

## Output
Test cases listing each expected header and value, cookie attributes and the CSRF refusal case.

## Quality checks
- Each state-changing endpoint has a CSRF test.
- Header expectations include values, not just presence.
- CORS is tested with credentials.

## Error handling
If an API uses bearer tokens in headers only, record that CSRF does not apply and why.

## Security
Header checks are passive and safe; still test only authorised environments.

## Limitations
A strong CSP may be impossible immediately; record the gap with a plan.

## Example
POST /settings from another origin without the token returns 403; HTML responses carry HSTS max-age at least one year and CSP without unsafe-inline scripts.

## Anti-patterns
- Checking headers on one page only.
- Access-Control-Allow-Origin: * with credentials.
- Accepting missing CSP because the app "has no user content".
