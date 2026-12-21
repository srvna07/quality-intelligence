---
name: Authorization and Access Control Testing
description: Verifies role-based and resource-level access control with a role-by-action matrix, horizontal and vertical privilege checks, tenant isolation and audit of denials.
domain: security
category: Identity security
stages: [requirement-analysis, test-scenario-design, test-case-generation, test-case-review, coverage-analysis]
keywords: [authorisation, authorization, permission, role, rbac, access, privilege, tenant, isolation, admin, owner]
triggers: [admin, role, permission, only the owner, cannot access, project members, tenant, viewer, access control, rbac]
inputs: [Roles and permissions, Resources and ownership, Tenancy model]
tools: [pytest, requests, playwright]
standards: ["OWASP ASVS 4.0 (V4 access control)", "OWASP Top 10 A01 Broken Access Control", "NIST RBAC model"]
evaluation:
  - stage: test-scenario-design
    input: "Only project members can view the project; viewers cannot edit; an admin role can manage permissions for the tenant."
  - stage: requirement-analysis
    input: "Role based access control: each employee has a different role per project with different permissions."
---

# Authorization and Access Control Testing

## Purpose
Broken access control is the most common serious web weakness. Every action on every resource must check who is asking, server-side.

## When to use
Use for any feature with roles, ownership, sharing, multi-tenancy or administration.

## Inputs
The roles and permissions, resources and ownership rules, and the tenancy model.

## Method
1. Build a matrix: roles (and anonymous) x actions x resource ownership (own, same tenant, other tenant).
2. Fill the expected outcome from the rules; unanswered cells are specification gaps.
3. Vertical checks: lower roles calling higher-role actions directly through the API.
4. Horizontal checks: same role, other user's or other tenant's resource ids.
5. Changes take effect: remove a role or membership and confirm access is refused on the next request.
6. Indirect paths: exports, search results, notifications, file downloads and websockets also respect access.
7. Denials are logged without leaking whether the resource exists.

## Techniques
- Access control matrix.
- Two-user, two-tenant setup.
- Permission change propagation tests.

## Standards
ASVS V4 defines access control requirements, including deny by default and server-side enforcement; the NIST RBAC model defines roles, permissions and sessions.

## Tools
pytest with requests for the matrix at API level; Playwright for UI confirmation of key cases.

## Output
Scenarios per role and resource type; test cases per matrix cell that matters; gaps as ambiguities.

## Quality checks
- Every role has tests for actions it must not perform.
- Cross-tenant access is tested for each resource type.
- Revoked access is tested on the next request, not after re-login only.

## Error handling
If roles are configurable, test with a custom role holding a single permission to confirm granularity.

## Security
Test accounts per role and tenant; never share real admin credentials.

## Limitations
The matrix grows quickly; prioritise by data sensitivity.

## Example
Viewer in project A: GET project A 200, PATCH project A 403, GET project B 404; after removal from A, GET project A 403 immediately.

## Anti-patterns
- Testing only what the UI shows.
- One admin account for all tests.
- Assuming a cached permission is acceptable for hours.
