---
name: Acceptance Criteria Validation
description: Reviews acceptance criteria for testability, measurability and coverage, rewrites vague criteria as Given-When-Then examples, and flags missing negative and boundary criteria.
domain: requirements
category: Acceptance criteria
stages: [requirement-analysis, work-item-assessment, test-scenario-design]
keywords: [acceptance, criteria, gherkin, given, when, then, measurable, testable, definition, done]
triggers: [acceptance criteria, given, definition of done, should be able to, must]
inputs: [Acceptance criteria list, Story or requirement description, Business rules]
tools: [llm-gateway]
standards: ["ISTQB Foundation Level (acceptance criteria)", "Behaviour-driven development (Gherkin)", "ISO/IEC/IEEE 29148"]
evaluation:
  - stage: requirement-analysis
    input: "Acceptance criteria: Given a logged in user, when they open settings, then they should be able to change the language."
---

# Acceptance Criteria Validation

## Purpose
Make every acceptance criterion something a tester can pass or fail without asking anyone. Vague criteria ("fast", "user friendly", "works correctly") cannot fail, so they cannot protect the release.

## When to use
Use whenever a requirement has acceptance criteria, and especially when criteria use words such as should, must, fast, easy, appropriate or correct.

## Inputs
The criteria list, the requirement description and any business rules already extracted.

## Method
1. Split compound criteria so each states one observable outcome.
2. Check each criterion is observable (a visible result, stored value, message or status code), measurable (numbers, limits, formats) and unambiguous (one reading).
3. Rewrite vague criteria as Given-When-Then with concrete values, keeping the original meaning; mark the rewrite as a suggestion.
4. Look for missing categories: the error path, invalid input, boundaries of each limit, permissions, empty states and concurrency.
5. Check criteria do not contradict each other or the description.
6. Record each criterion that needs a product decision as an open question.

## Techniques
- Specification by example: one concrete example per rule.
- Weasel-word scan: should, could, fast, simple, appropriate, etc.
- Missing-negative check: every allowed action needs a matching refused action.

## Standards
ISTQB defines acceptance criteria as conditions the product must meet to be accepted; they form part of the test basis. BDD Given-When-Then gives each criterion a precondition, an action and an observable result. ISO/IEC/IEEE 29148 asks requirements to be verifiable and singular.

## Tools
Analysis only.

## Output
Business rules gain the measurable limits found; ambiguities list each vague or contradictory criterion with the question that would fix it; scenario design uses the Given-When-Then examples as starting scenarios.

## Quality checks
- Every rewritten criterion names a precondition, an action and an observable result.
- Each limit in the criteria has its boundary listed.
- At least one negative criterion exists for each permission or validation rule.
- No criterion was dropped while splitting.

## Error handling
With no acceptance criteria at all, state that the requirement is not ready for test design and list the criteria that would be needed, as questions.

## Security
Criteria about authentication, permissions and personal data are always checked for their refusal path.

## Limitations
The skill can propose concrete values, but only the product owner can confirm them.

## Example
"Search should be fast" becomes "Given 10,000 products, when a shopper searches for a single word, then results appear within 2 seconds (value to confirm)."

## Anti-patterns
- Rewriting criteria so they are easier to test but no longer what the business asked.
- Accepting "the system works correctly" as a criterion.
- Writing UI steps into criteria ("click the blue button") instead of outcomes.
- Ignoring contradictions because each criterion looks fine alone.
