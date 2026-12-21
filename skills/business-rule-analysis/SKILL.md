---
name: Business Rule Analysis
description: Extracts business rules from a requirement as atomic, testable statements, classifies them, and finds the conditions, limits and exceptions that need test coverage.
domain: requirements
category: Business rules
stages: [requirement-analysis, test-scenario-design, test-case-generation]
keywords: [rule, policy, discount, eligibility, calculation, tax, fee, limit, threshold, condition, exception]
triggers: [discount, eligible, only if, unless, calculated, fee, tax, refund, coupon, loyalty, pricing, checkout]
inputs: [Requirement description, Acceptance criteria, Domain glossary]
tools: [llm-gateway]
standards: ["ISTQB Foundation Level (decision tables)", "Business rules classification (constraints, computations, inferences, action enablers)"]
evaluation:
  - stage: requirement-analysis
    input: "At checkout, orders over 100 USD get a 10% discount unless a coupon is already applied. Tax is calculated after the discount."
  - stage: test-case-generation
    input: "Loyalty members are eligible for free shipping only if the order weighs under 5 kg."
---

# Business Rule Analysis

## Purpose
Business rules decide money, eligibility and access. Making each one explicit and testable is the cheapest way to prevent the most expensive defects.

## When to use
Use when a requirement involves pricing, discounts, fees, tax, eligibility, limits, approvals or any "only if / unless / except" logic.

## Inputs
The requirement text, its criteria and any glossary terms.

## Method
1. Extract each rule as one atomic sentence: "When <condition>, <outcome>".
2. Classify it: constraint (must or must not), computation (a formula), inference (a derived fact), or action enabler (triggers an action).
3. For computations, write the formula with units, rounding and order of operations (for example, discount before tax).
4. List every condition variable and its values, including the boundaries of numeric thresholds.
5. Find exceptions and precedence: which rule wins when two apply.
6. Mark rules with missing values, units or precedence as ambiguities.

## Techniques
- Rule atomisation and classification.
- Decision table for rules with two or more conditions (see Decision Table Testing).
- Formula walkthrough with worked numbers, including rounding.

## Standards
ISTQB recommends decision tables for combinations of conditions and boundary value analysis for numeric limits; this skill prepares both by making conditions explicit.

## Tools
Analysis only. Formulas can later be checked with pytest parameterised tests.

## Output
Business rules hold the atomic statements and formulas; data inputs list each condition variable with its range; risks cover precedence conflicts and rounding; ambiguities list missing values and precedence questions.

## Quality checks
- Each rule has one condition set and one outcome.
- Each formula states units, rounding and order.
- Precedence is explicit wherever two rules can apply together.
- Every numeric threshold is listed for boundary testing.

## Error handling
When a rule refers to a term that is never defined (for example "premium customer"), keep the rule and add the definition as a question.

## Security
Rules that grant money or privileges need a refusal test: the same action when the condition is false.

## Limitations
The analysis follows the written rules; regulatory rules not mentioned in the requirement must come from the business.

## Example
"Orders over 100 USD get 10% off unless a coupon is applied; tax after discount." Rules: R1 total > 100 and no coupon gives 10% off; R2 a coupon disables R1; R3 tax applies to the discounted total. Boundaries: 100.00 and 100.01. Question: is "over 100" before or after shipping?

## Anti-patterns
- Copying the paragraph as one rule.
- Ignoring rounding until a test fails by one cent.
- Assuming the precedence that seems obvious.
