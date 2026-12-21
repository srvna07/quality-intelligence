---
name: Bug Report Quality
description: "Writes and reviews defect reports so anyone can reproduce them: precise title, environment, minimal steps, expected versus actual, evidence and impact, with no sensitive data."
domain: defect-release
category: Defect management
stages: [defect-report, duplicate-detection]
keywords: [bug, report, reproduce, steps, expected, actual, evidence, environment, title, defect]
triggers: [bug report, steps to reproduce, cannot reproduce, defect report, file a bug, raise an issue]
inputs: [Failure details, Environment, Evidence]
tools: [llm-gateway]
standards: ["ISO/IEC/IEEE 29119-3 (incident report)", "ISTQB defect report contents"]
evaluation:
  - stage: defect-report
    input: "File a bug with clear steps to reproduce; the developer said they cannot reproduce the last defect report."
---

# Bug Report Quality

## Purpose
A defect that cannot be reproduced does not get fixed. A good report saves the developer's time and makes triage fast.

## When to use
Use when drafting a defect from a failure and when reviewing reports before submitting them to GitHub or Azure DevOps.

## Inputs
The failure details, environment and evidence.

## Method
1. Title: component, action and symptom in one line ("Checkout: Pay button stays disabled after valid card entry").
2. Environment: build or version, environment name, browser and OS, user role.
3. Preconditions and minimal steps: shortest numbered path that reproduces it, with test data.
4. Expected result from the requirement, actual result observed, both specific.
5. Evidence: screenshot or trace reference, error message, failing request (method, path, status).
6. Impact and frequency: who is affected and how often it reproduces.
7. Remove secrets, tokens and personal data from everything.

## Techniques
- Minimal reproduction.
- Expected from the specification, not from opinion.
- Evidence linking.

## Standards
ISO/IEC/IEEE 29119-3 lists incident report fields; ISTQB describes the objectives of defect reports.

## Tools
Analysis only.

## Output
Defect report fields filled to this standard; duplicate detection compares on title, steps and symptom.

## Quality checks
- Steps are minimal and numbered.
- Expected and actual are specific and different.
- No secrets or personal data.

## Error handling
If reproduction is intermittent, state the frequency and conditions observed.

## Security
Security defects keep exploit detail minimal in shared trackers and follow the disclosure process.

## Limitations
Reports reflect what was observed; root cause belongs in triage.

## Example
Expected: "Pay is enabled once a valid test card is entered (AC 3)." Actual: "Pay stays disabled; console shows TypeError in card-form.js".

## Anti-patterns
- Title "It doesn't work".
- Long narratives instead of steps.
- Pasting full request headers with tokens.
