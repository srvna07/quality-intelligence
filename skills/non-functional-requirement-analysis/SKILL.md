---
name: Non-Functional Requirement Analysis
description: Identifies stated and implied quality requirements using the ISO/IEC 25010 model, makes each one measurable and routes it to the right kind of testing.
domain: requirements
category: Quality attributes
stages: [requirement-analysis, test-scenario-design, coverage-analysis]
keywords: [performance, availability, reliability, usability, accessibility, scalability, latency, uptime, compatibility, maintainability, portability]
triggers: [response time, within seconds, concurrent users, uptime, available 24, wcag, accessible, scalable, browser support, mobile devices]
inputs: [Requirement and criteria, Service level targets, Platform list]
tools: [llm-gateway]
standards: ["ISO/IEC 25010 product quality model", "ISTQB non-functional testing", "WCAG 2.2"]
evaluation:
  - stage: requirement-analysis
    input: "Search must respond within 2 seconds for 500 concurrent users and be accessible to screen reader users."
---

# Non-Functional Requirement Analysis

## Purpose
Quality attributes are often implied rather than written. Making them explicit and measurable stops performance, security and accessibility from being discovered by users.

## When to use
Use when a requirement mentions speed, load, availability, accessibility, compatibility, security or reliability, and for any public or high-traffic feature even when they are not mentioned.

## Inputs
The requirement, criteria, any service level targets and the supported platform list.

## Method
1. Walk the ISO/IEC 25010 characteristics: functional suitability, performance efficiency, compatibility, interaction capability (usability, accessibility), reliability, security, maintainability, flexibility (portability), safety.
2. For each relevant one, write a measurable statement with a metric, a target and a condition (for example p95 latency under 2 s at 500 concurrent users).
3. Mark implied requirements (not written but expected) separately from stated ones.
4. Route each statement to its testing type: load, security, accessibility, compatibility, resilience.
5. Note what environment or tool each type needs.

## Techniques
- ISO/IEC 25010 characteristic walk-through.
- Metric-target-condition formulation.
- Implied quality inference from feature type (public pages imply accessibility and cross-browser support).

## Standards
ISO/IEC 25010 defines the product quality model; ISTQB describes non-functional test types; WCAG 2.2 AA is the usual accessibility target.

## Tools
Analysis only; downstream skills use k6, JMeter, axe-core, Lighthouse and OWASP ZAP.

## Output
Business rules get the measurable targets; risks get quality attributes with no target; ambiguities ask for missing targets; scenarios get one per quality statement with the test type named.

## Quality checks
- Each statement has a metric, a target and a condition.
- Implied requirements are labelled as implied.
- Each statement names its testing type.

## Error handling
If no targets exist, propose common defaults clearly marked as proposals for confirmation.

## Security
Always consider confidentiality, integrity and authenticity for features that handle personal or payment data.

## Limitations
Targets proposed here are not service level agreements until the business approves them.

## Example
"Search within 2 s for 500 users, accessible": performance p95 < 2 s at 500 concurrent virtual users (load test); WCAG 2.2 AA for results list, including announcements of result counts (accessibility test).

## Anti-patterns
- "The system should be fast" accepted as a requirement.
- Averages instead of percentiles.
- Treating accessibility as optional polish.
