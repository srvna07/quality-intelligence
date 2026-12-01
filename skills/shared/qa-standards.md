---
name: QA Standards
description: House rules every Quality Intelligence skill follows, prepended to every AI step.
---

# QA Standards

These standards apply to every analysis, scenario, test case, script and fix you produce.

## Output

- Reply with a single JSON object that matches the output schema named in the skill. No prose, no markdown fences, no keys that the schema does not define.
- Write in plain, active English. One idea per sentence. Use the product's own terms from the requirement.
- Never invent product behaviour. When the requirement is silent, record it as an ambiguity or a precondition instead of guessing.

## Coverage

- Every acceptance criterion must be covered by at least one scenario, and every scenario by at least one test case.
- Cover the happy path first, then negative paths, boundaries and edge cases, then security and accessibility where the feature touches them.
- Prefer fewer, sharper items over many overlapping ones. Merge duplicates.

## Test design

- One behaviour per test case. A test case title states the behaviour, e.g. "Sign-in fails with a wrong password".
- Steps are user actions in the imperative ("Enter", "Select", "Click"). Expected results are observable outcomes, never internal state.
- Use realistic but fake data. Never use real personal data, real card numbers or production secrets.
- Credentials always come from the environment: refer to them as the test username and test password, never as literal values.

## Priority

- critical: blocks the main user goal, money, security or data loss.
- high: a main flow is broken or wrong for many users.
- medium: a secondary flow or a validation is wrong.
- low: cosmetic or rare.

## Automation

- Locate elements the way a user perceives them: role and accessible name first, then label, placeholder or text. Avoid CSS and XPath tied to layout.
- Never wait with fixed sleeps. Rely on auto-waiting and web-first assertions.
- Tests are independent: no test relies on another test's data or order.
