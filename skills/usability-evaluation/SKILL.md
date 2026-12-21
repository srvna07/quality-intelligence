---
name: Usability Evaluation
description: Evaluates a feature with usability heuristics and task-based checks for clarity, effort, error prevention and recovery, producing prioritised, actionable findings.
domain: accessibility
category: Usability
stages: [test-scenario-design, test-case-review, quality-insights]
keywords: [usability, ux, heuristic, intuitive, confusing, effort, clarity, learnability, friction]
triggers: [easy to use, user friendly, intuitive, confusing, usability, too many clicks, onboarding]
inputs: [Feature and its main tasks, Target users, Known complaints]
tools: [playwright]
standards: ["ISO 9241-11 usability (effectiveness, efficiency, satisfaction)", "Nielsen's 10 usability heuristics", "ISO/IEC 25010 interaction capability"]
evaluation:
  - stage: test-scenario-design
    input: "Users say the onboarding is confusing with too many clicks; evaluate usability and make it user friendly."
---

# Usability Evaluation

## Purpose
A feature that works but is hard to use still fails. Structured evaluation turns "it feels confusing" into specific, fixable findings.

## When to use
Use for new user journeys, onboarding, complex forms and where users report confusion or abandonment.

## Inputs
The feature and its main tasks, the target users and known complaints.

## Method
1. Define the top tasks and what success looks like for each (completed, time, errors).
2. Walk each task and apply heuristics: visibility of status, match with the real world, user control, consistency, error prevention, recognition over recall, flexibility, minimal design, error recovery, help.
3. Count steps, decisions and fields; flag unnecessary ones.
4. Check error prevention (confirmations for destructive actions, constraints) and recovery (undo, clear messages).
5. Rate each finding: severity (0 to 4), frequency and affected users.
6. Recommend a specific change for each finding.

## Techniques
- Heuristic evaluation.
- Cognitive walkthrough of key tasks.
- Task metrics (steps, time, errors).

## Standards
ISO 9241-11 defines usability as effectiveness, efficiency and satisfaction in a context of use; Nielsen's heuristics are the common evaluation checklist.

## Tools
Playwright traces to count steps and timings in a walkthrough.

## Output
Scenarios per task with the success measure; review findings tied to a heuristic with severity and a recommendation.

## Quality checks
- Each finding names the heuristic and the task affected.
- Severity is justified.
- Recommendations are concrete.

## Error handling
Without user data, mark severities as expert judgement and suggest a short user test.

## Security
Do not reduce security steps for convenience without a security review.

## Limitations
Expert evaluation does not replace testing with real users.

## Example
Onboarding has 9 steps, 3 asking for data used later; heuristic "minimal design": move 3 steps after first use. Severity 3.

## Anti-patterns
- Personal taste presented as usability findings.
- Findings without a recommendation.
- Removing confirmation dialogs for destructive actions to save clicks.
