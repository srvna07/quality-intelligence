---
name: State Transition Testing
description: Models an entity's lifecycle as states, events and guards, then tests valid transitions, invalid transitions and sequences, including timeouts and repeated events.
domain: test-design
category: Specification-based techniques
stages: [test-scenario-design, test-case-generation, test-case-review]
keywords: [state, status, transition, lifecycle, workflow, pending, approved, cancelled, expired, locked]
triggers: [status, pending, approved, rejected, cancelled, expired, locked, draft, published, shipped, refunded]
inputs: [States and statuses, Events and actions, Rules and time limits]
tools: [pytest, playwright]
standards: ["ISTQB Foundation Level (state transition testing)", "ISO/IEC/IEEE 29119-4"]
evaluation:
  - stage: test-scenario-design
    input: "An order moves from pending to paid to shipped. It can be cancelled while pending. Accounts are locked after 5 failed attempts and unlocked after 15 minutes."
---

# State Transition Testing

## Purpose
Many defects are about order: actions allowed in the wrong state, missing transitions, or states that can never be left. A state model makes them visible and testable.

## When to use
Use when entities have statuses (orders, accounts, documents, tickets, sessions), when actions depend on the current status, or when time changes status (expiry, lockout).

## Inputs
The states, the events or actions, guards (conditions) and time limits.

## Method
1. List states, including initial and final states.
2. List events and, for each state, the resulting state and action. Draw or tabulate the model.
3. Mark every state-event pair with no defined transition: these must be refused or are gaps.
4. Derive tests for 0-switch coverage (every valid transition once).
5. For high risk, add 1-switch coverage (every pair of consecutive transitions).
6. Add invalid transition tests (event in a state that does not allow it), repeated events (double submit) and time-based transitions with clock control.

## Techniques
- State transition table and diagram.
- 0-switch and 1-switch (N-switch) coverage.
- Invalid transition testing.

## Standards
ISTQB and ISO/IEC/IEEE 29119-4 define state transition testing and coverage levels by transitions and transition pairs.

## Tools
pytest for API-level state checks; Playwright for UI flows; clock control or test hooks for time-based transitions.

## Output
Scenarios per transition group; test cases with start state, event, expected end state and side effects; gaps listed as ambiguities.

## Quality checks
- Every valid transition is covered.
- At least the high-risk invalid transitions are tested.
- Time-based transitions use controlled time, not real waiting.
- Side effects (emails, refunds, audit) are checked per transition.

## Error handling
If the model has states with no exit or unreachable states, report them as specification defects.

## Security
Test that a user cannot force a transition they are not allowed to make, for example approving their own request.

## Limitations
The model only covers the states written down; hidden technical states (retries, partial failures) need extra thought.

## Example
Order: pending to paid (pay), pending to cancelled (cancel), paid to shipped (ship). Invalid: cancel when shipped, ship when pending. Repeated: pay twice must not charge twice.

## Anti-patterns
- Testing only the happy path through the lifecycle.
- Waiting real minutes for expiry in automated tests.
- Ignoring what happens to related data on each transition.
