---
name: Testability Assessment
description: Judges whether a requirement can be tested as written, covering observability, controllability, test data and environment needs, and lists what must change before testing.
domain: requirements
category: Readiness
stages: [requirement-analysis, work-item-assessment]
keywords: [testability, observable, controllable, environment, stub, mock, sandbox, readiness, dependency, oracle]
triggers: [third party, external service, sandbox, cannot be tested, depends on, test environment, ready for testing]
inputs: [Requirement and criteria, Integrations, Environment notes]
tools: [llm-gateway]
standards: ["ISO/IEC 25010 (testability as part of maintainability)", "ISTQB test basis review", "Definition of Ready practice"]
evaluation:
  - stage: work-item-assessment
    input: "The invoice is sent by a third party billing service. Depends on the partner sandbox being available. Ready for testing?"
---

# Testability Assessment

## Purpose
Find out early whether a requirement can actually be verified: whether results can be observed, inputs controlled and dependencies replaced. Untestable work gets stuck at the end of a sprint.

## When to use
Use when deciding if an item is ready for testing, and for anything that depends on external services, timing, randomness or data that testers cannot create.

## Inputs
The requirement, its criteria, integrations it touches and any environment notes.

## Method
1. Observability: for each criterion, name where the result can be seen (screen, API response, database row, log, email). Flag results with no visible effect.
2. Controllability: list the inputs and states a tester must set up; flag ones that need production data, real money or long waits.
3. Dependencies: list external systems and whether a sandbox, stub or contract test exists.
4. Test oracle: say how a tester knows the right answer (a rule, a calculation, a reference system).
5. Data: list the test data needed and how to create it safely.
6. Give a readiness verdict (ready, ready with conditions, not ready) and the actions to make it ready.

## Techniques
- Observability and controllability review.
- Dependency mapping with stub or sandbox options.
- Oracle identification.

## Standards
ISO/IEC 25010 names testability as a sub-characteristic of maintainability. A Definition of Ready checks that criteria, data and environments exist before work starts.

## Tools
Analysis only.

## Output
Put blockers in risks and ambiguities, data needs in data inputs, and the readiness verdict with its conditions in the summary.

## Quality checks
- Every criterion has an observation point.
- Every external dependency has a stub, sandbox or a stated gap.
- The verdict follows from the blockers listed.

## Error handling
When environment details are unknown, say so as a condition of readiness rather than assuming one exists.

## Security
Never propose using production personal data as test data; propose synthetic or masked data.

## Limitations
The assessment reflects the information given; environment availability must be confirmed by the team.

## Example
"Invoice sent by a third-party billing service": observable only in the partner portal; not ready until a sandbox or webhook capture is available.

## Anti-patterns
- Calling an item ready because the description is long.
- Testing against production integrations because no sandbox exists.
- Ignoring time-based rules that need clock control.
