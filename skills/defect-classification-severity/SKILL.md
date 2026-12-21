---
name: Defect Classification, Severity and Priority
description: Classifies defects by type and area, sets severity from user and business impact and priority from urgency, using consistent written criteria.
domain: defect-release
category: Defect management
stages: [defect-report, failure-triage, duplicate-detection]
keywords: [severity, priority, classification, defect, bug, impact, blocker, critical, major, minor, triage]
triggers: [severity, priority, blocker, critical bug, crash, data loss, workaround, cosmetic]
inputs: [Defect description and evidence, Affected users and journeys, Release timeline]
tools: [llm-gateway]
standards: ["ISTQB defect management", "IEEE 1044 classification for software anomalies", "ISO/IEC/IEEE 29119-3 incident reports"]
evaluation:
  - stage: defect-report
    input: "Checkout crash causes data loss for all users with no workaround; set severity and priority."
---

# Defect Classification, Severity and Priority

## Purpose
Consistent severity and priority let teams fix the right defects first. Inconsistent ratings turn triage meetings into negotiations.

## When to use
Use whenever a defect is drafted or triaged.

## Inputs
The defect description and evidence, the affected users and journeys, and the release timeline.

## Method
1. Classify the type: functional, data, performance, security, accessibility, usability, compatibility, configuration.
2. Set severity from impact using written criteria: critical (data loss, security breach, core journey blocked for many users, no workaround); high (major function broken, workaround is hard); medium (function impaired with a reasonable workaround); low (cosmetic or minor).
3. Set priority from urgency: release blocking, next release, backlog; consider frequency, visibility and deadlines.
4. Record the reasoning in one sentence each.
5. Security and accessibility defects use their own guidance (CVSS, WCAG level) to inform severity.

## Techniques
- Criteria-based severity.
- Impact versus urgency separation.
- Classification taxonomy.

## Standards
ISTQB defect management separates severity (impact) from priority (urgency); IEEE 1044 provides a classification scheme; 29119-3 defines incident report contents.

## Tools
Analysis only.

## Output
Defect reports carry severity, priority (where the schema has it) and a one-line justification in the summary.

## Quality checks
- Severity follows the written criteria.
- Priority is justified separately from severity.
- Security issues reference their score or category.

## Error handling
If impact is unknown, set a provisional severity and say what evidence would confirm it.

## Security
Security defects are described without exploit details in widely shared trackers.

## Limitations
Final priority is a product decision; the rating is a recommendation.

## Example
Checkout crash for all users, no workaround: critical severity, release-blocking priority. Misaligned icon: low severity, backlog.

## Anti-patterns
- Everything is critical.
- Severity raised to get attention.
- Priority set without asking about release dates.
