---
name: Exploratory Test Design
description: Writes time-boxed exploratory charters with a mission, areas, heuristics and notes to capture, for learning, risk discovery and areas where scripted tests are thin.
domain: test-design
category: Experience-based techniques
stages: [test-scenario-design, coverage-analysis]
keywords: [exploratory, charter, session, heuristic, tour, explore, investigate, discovery]
triggers: [exploratory, explore, charter, new feature, unclear behaviour, investigate]
inputs: [Requirement, Risks, Areas with thin coverage]
tools: [playwright]
standards: ["ISTQB exploratory testing", "Session-based test management"]
evaluation:
  - stage: test-scenario-design
    input: "New feature with unclear behaviour; plan an exploratory charter to investigate the bulk edit screen."
---

# Exploratory Test Design

## Purpose
Exploration finds the problems no one thought to write a test for. A charter gives it a mission and a time box so it is focused and reportable.

## When to use
Use for new or poorly specified features, after major changes, for usability concerns and where risk is high but scripted coverage is thin.

## Inputs
The requirement, the risk list and known coverage gaps.

## Method
1. Write each charter as "Explore <area> with <resources> to discover <information>".
2. Time-box each session (60 to 90 minutes) and set one mission per session.
3. Pick heuristics to guide it: CRUD, boundaries, interruptions, user tours (money tour, landmark tour), data variations.
4. Define what to record: bugs, questions, risks, ideas for new scripted tests.
5. Prioritise charters by risk.
6. After sessions, convert repeatable findings into scripted test cases.

## Techniques
- Charter writing and session-based test management.
- Tours and heuristics (for example SFDIPOT for product elements).
- Debrief notes feeding scripted tests.

## Standards
ISTQB recognises exploratory testing as an experience-based technique; session-based test management makes it measurable.

## Tools
Playwright codegen or trace capture can record a session for later scripting.

## Output
Exploratory-type scenarios, one per charter, with mission, time box, heuristics and what to record in the description.

## Quality checks
- Each charter has one mission and a time box.
- Charters target risks or gaps, not the whole product.
- A debrief step turns findings into tests.

## Error handling
If no risks are known, start with a reconnaissance charter to learn the feature.

## Security
Explore only test environments and accounts set up for testing.

## Limitations
Results depend on the tester's skill and are not a coverage measure.

## Example
"Explore bulk edit with 500 mixed records to discover data loss or partial updates when a row fails validation." 90 minutes; heuristics: interruptions, large data, undo.

## Anti-patterns
- Charters with no mission ("test the app").
- Never converting findings into regression tests.
- Using exploration instead of covering written requirements.
