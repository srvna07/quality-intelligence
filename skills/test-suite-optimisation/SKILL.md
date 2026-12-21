---
name: Test Suite Optimisation and Deduplication
description: Finds duplicate and overlapping test cases, merges or removes redundant ones, and keeps coverage of criteria, partitions and risks intact.
domain: test-design
category: Suite maintenance
stages: [test-case-review, coverage-analysis, quality-insights]
keywords: [duplicate, redundant, overlap, optimise, prune, merge, suite, maintenance]
triggers: [duplicate test, redundant, overlapping, too many tests, slow suite, prune]
inputs: [Test cases with steps and links, Coverage map, Run history]
tools: [llm-gateway]
standards: ["ISTQB test maintenance", "ISO/IEC/IEEE 29119-2 (test completion and maintenance)"]
evaluation:
  - stage: test-case-review
    input: "These test cases look redundant and overlapping; find duplicate tests we can prune."
---

# Test Suite Optimisation and Deduplication

## Purpose
Duplicate tests cost run time and maintenance and make failures noisy. Removing them must never remove coverage.

## When to use
Use when suites grow slow, reviews find similar cases, or generated tests repeat each other.

## Inputs
Test cases with steps and links to criteria, the coverage map and run history.

## Method
1. Group test cases by linked criterion and scenario.
2. Within a group, compare objectives, steps, data and expected results; similarity in steps alone is not duplication if data targets a different partition.
3. Classify pairs: exact duplicate, subsumed (one covers everything the other does), overlapping (shared prefix), distinct.
4. For subsumed and exact duplicates, keep the clearer, more reliable one; for overlaps, consider merging into one data-driven test.
5. Check coverage after each removal: every criterion, partition, boundary and risk still has a test.
6. Report the change in test count and run time.

## Techniques
- Similarity clustering by criterion and objective.
- Subsumption analysis.
- Data-driven consolidation.

## Standards
ISTQB treats test maintenance as part of keeping testware useful; 29119-2 includes test completion activities such as archiving and cleaning testware.

## Tools
Analysis only.

## Output
Review findings name duplicates and the case to keep; coverage analysis confirms no gap was created.

## Quality checks
- No removal leaves a criterion, partition or risk uncovered.
- Data-driven merges keep every original data value.
- Flaky tests are fixed, not dropped as duplicates.

## Error handling
When links are missing, do not remove tests; flag them for linking first.

## Security
Never remove security or permission tests as duplicates of functional ones.

## Limitations
Similarity analysis can miss duplicates written very differently; reviewers confirm before deletion.

## Example
Three login tests with the same steps and valid data differ only in browser: merge into one test parameterised by browser.

## Anti-patterns
- Deleting tests to make the suite faster without a coverage check.
- Calling tests with different data partitions duplicates.
- Removing the reliable test and keeping the flaky one.
