---
name: Requirement Completeness and Ambiguity Review
description: Finds missing information, ambiguous wording, contradictions and gaps in a requirement using a structured checklist, and turns each into a precise question.
domain: requirements
category: Requirement review
stages: [requirement-analysis, work-item-assessment]
keywords: [ambiguity, ambiguous, completeness, gap, missing, contradiction, unclear, tbd, assumption, vague]
triggers: [tbd, to be decided, etc, and so on, as appropriate, if needed, some, various, approximately]
inputs: [Requirement description, Acceptance criteria, Comments, Related items]
tools: [llm-gateway]
standards: ["ISO/IEC/IEEE 29148 (requirement quality)", "ISTQB static testing (reviews)", "IEEE 830 completeness concepts"]
evaluation:
  - stage: requirement-analysis
    input: "Users can upload various documents as appropriate. File size limits TBD. Admins may approve some uploads."
---

# Requirement Completeness and Ambiguity Review

## Purpose
Catch the defects that live in the requirement itself. A missing rule found now costs a question; found in production it costs a release.

## When to use
Use on every new or changed requirement, and always when the text contains TBD, etc., "as appropriate", "some", "various", "approximately" or pronouns with unclear subjects.

## Inputs
Description, acceptance criteria, comments and linked items.

## Method
1. Run the completeness checklist: actors, triggers, inputs with formats and limits, outputs, error handling, states and transitions, permissions, data retention, notifications, audit, performance expectations, dependencies.
2. Mark each checklist item as stated, implied or missing. Only stated items count as complete.
3. Scan for ambiguity: vague quantifiers, undefined terms, passive voice hiding the actor, "and/or", unbound pronouns, optional words (may, might, could).
4. Look for contradictions between description, criteria and comments.
5. For each finding write a question that can be answered with a fact, offering options where helpful.
6. Rank findings by impact: money, security, data loss and legal first.

## Techniques
- Checklist-based review (ISTQB static testing).
- Perspective-based reading: read once as the end user, once as the tester, once as the operator.
- Ambiguity lexicon scan.

## Standards
ISO/IEC/IEEE 29148 lists the characteristics of a good requirement: complete, consistent, unambiguous, verifiable. ISTQB treats reviews as static testing that finds defects before code exists.

## Tools
Analysis only.

## Output
Write each finding to ambiguities as a question; put stated limits and formats into business rules and data inputs; list high-impact gaps among the risks.

## Quality checks
- Each question is answerable with a fact or a choice.
- No finding repeats another in different words.
- Contradictions quote both conflicting statements.
- The ranking puts money, security and data loss first.

## Error handling
If the requirement is too short to review, return the full checklist as missing items instead of guessing.

## Security
Missing permission and audit rules are always reported, even when the requirement seems unrelated to security.

## Limitations
The review finds gaps in what is written; it cannot know business intent that was never written down.

## Example
"Users can upload various documents." Questions: which file types, the maximum size, who can see uploads, how long files are kept, and what happens to an infected file.

## Anti-patterns
- Asking "can you clarify?" without saying what is unclear.
- Filling gaps with industry defaults and presenting them as requirements.
- Listing dozens of trivial questions that hide the important ones.
