---
name: GraphQL Testing
description: Tests GraphQL schemas, queries, mutations and subscriptions, including field-level authorisation, error shapes, query depth and cost limits, and N+1 performance risks.
domain: api
category: API testing
stages: [test-scenario-design, test-case-generation, test-case-review]
keywords: [graphql, query, mutation, subscription, resolver, schema, introspection, fragment]
triggers: [graphql, mutation, query depth, resolver, subscription]
inputs: [GraphQL schema, Operations used by clients, Authorisation rules]
tools: [playwright, requests, pytest]
standards: ["GraphQL specification", "OWASP GraphQL Cheat Sheet", "OWASP API Security Top 10 (2023)"]
evaluation:
  - stage: test-case-generation
    input: "The GraphQL mutation updateProfile and the orders query must respect field authorisation and query depth limits."
---

# GraphQL Testing

## Purpose
GraphQL puts one endpoint in front of everything, so authorisation, validation and cost control happen per field and per resolver. Tests must follow that shape.

## When to use
Use when the product exposes a GraphQL API or a requirement mentions queries, mutations or subscriptions.

## Inputs
The schema, the operations clients actually use and the authorisation rules.

## Method
1. Validate schema rules: required arguments, enums and input types refuse invalid values with GraphQL errors.
2. Test each mutation for success, validation errors and side effects.
3. Test field-level authorisation: a user without rights gets null with an error for that field, not data.
4. Test depth, complexity and rate limits with nested and aliased queries.
5. Check errors use the standard errors array without stack traces.
6. Check introspection is disabled or restricted in production if that is the policy.
7. Watch resolver performance for lists (N+1 query problems).

## Techniques
- Schema-driven partitioning of arguments.
- Field-level authorisation matrix.
- Abuse cases: deep nesting, alias batching, large lists.

## Standards
The GraphQL specification defines validation and error format; the OWASP GraphQL Cheat Sheet covers depth limits, introspection and batching attacks.

## Tools
Playwright APIRequestContext or requests posting operations to the endpoint; pytest for assertions.

## Output
Test cases contain the operation text, variables, expected data and expected errors.

## Quality checks
- Each mutation has success and failure tests.
- Authorisation is tested per sensitive field.
- Depth or cost limits are tested with a query that should be refused.

## Error handling
If the schema is unavailable, derive operations from client code and record the gap.

## Security
Abuse queries run only against test environments.

## Limitations
Subscriptions need a WebSocket client; plan them separately.

## Example
Query orders { items { product { reviews { author { email } } } } } as a regular user: email is null with an authorisation error; a 15-level nested query is refused by the depth limit.

## Anti-patterns
- Treating HTTP 200 as success; GraphQL returns errors with 200.
- Testing only queries the UI uses today.
- Leaving introspection open by accident.
