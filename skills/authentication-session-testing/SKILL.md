---
name: Authentication and Session Testing
description: Tests sign-in, password rules, lockout, multi-factor flows, password reset, session lifetime, logout and token handling against ASVS requirements.
domain: security
category: Identity security
stages: [test-scenario-design, test-case-generation, test-case-review]
keywords: [authentication, login, password, session, token, mfa, lockout, reset, logout, cookie, jwt]
triggers: [login, sign in, password, reset link, session, remember me, two factor, mfa, lockout, logout, token]
inputs: [Authentication flows, Password policy, Session settings]
tools: [playwright, requests, pytest]
standards: ["OWASP ASVS 4.0 (V2 authentication, V3 session management)", "NIST SP 800-63B", "OWASP WSTG authentication tests"]
evaluation:
  - stage: test-scenario-design
    input: "Users sign in with a password, accounts lock after 5 failed attempts, and the password reset link expires after 1 hour."
---

# Authentication and Session Testing

## Purpose
Authentication protects every other control. Weak lockout, reset or session handling leads directly to account takeover.

## When to use
Use for sign-in, sign-up, password reset, multi-factor, remember-me, single sign-on and any token-based API access.

## Inputs
The authentication flows, password policy and session settings.

## Method
1. Sign-in: valid credentials, wrong password, unknown user (same generic message and similar timing), locked and disabled accounts.
2. Password policy: minimum length, breached-password check if specified, no truncation, paste allowed.
3. Lockout or throttling after repeated failures, and unlock behaviour.
4. Reset: link single-use, expires, invalidated by a newer link, same response for unknown emails, sessions revoked after change where specified.
5. Sessions: cookie flags (Secure, HttpOnly, SameSite), idle and absolute timeout, logout invalidates the session server-side, new session id after sign-in.
6. Tokens: expired, tampered signature, wrong audience or issuer are refused; refresh token rotation if used.
7. Multi-factor: cannot be skipped by calling later steps directly.

## Techniques
- ASVS-driven checklists.
- Enumeration checks (messages and timing).
- Token tampering with test keys.

## Standards
OWASP ASVS V2 and V3 define authentication and session requirements; NIST SP 800-63B gives password and authenticator guidance (length over complexity, breached password screening).

## Tools
Playwright for flows and cookie inspection; requests or pytest for token and API checks.

## Output
Scenarios per flow; test cases with exact expected messages, cookie attributes and token outcomes.

## Quality checks
- Unknown-user and wrong-password responses are compared.
- Logout is verified server-side by reusing the old session.
- Reset links are tested for reuse and expiry.

## Error handling
Where timing comparisons are noisy, report them as indicative, not proof.

## Security
Use test accounts only; never collect real passwords; keep throttling tests in test environments.

## Limitations
Single sign-on providers' own controls are out of scope; test the integration.

## Example
Reset link used once works, second use shows "link expired"; old session cookie after logout returns 401 on the profile API.

## Anti-patterns
- Only testing that a correct password signs in.
- Checking logout by looking at the UI only.
- Different messages for unknown users and wrong passwords.
