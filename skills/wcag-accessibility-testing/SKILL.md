---
name: WCAG Accessibility Testing
description: Plans accessibility testing against WCAG 2.2 AA, combining automated axe-core checks with manual keyboard, screen reader, zoom and reflow checks.
domain: accessibility
category: Accessibility
stages: [requirement-analysis, test-scenario-design, test-case-generation, playwright-python-script, test-case-review]
keywords: [accessibility, wcag, a11y, axe, disability, assistive, compliance, inclusive]
triggers: [accessible, accessibility, wcag, screen reader, keyboard only, a11y, disability, section 508, en 301 549]
inputs: [Pages and components, User journeys, Target conformance level]
tools: [axe-core, playwright, lighthouse]
standards: ["WCAG 2.2 Level AA", "EN 301 549", "Section 508", "WAI-ARIA Authoring Practices"]
evaluation:
  - stage: test-scenario-design
    input: "The checkout must be accessible to screen reader and keyboard only users and meet WCAG 2.2 AA."
  - stage: playwright-python-script
    input: "Add an automated accessibility check with axe for WCAG violations on the landing page."
---

# WCAG Accessibility Testing

## Purpose
Accessibility lets everyone use the product and is a legal requirement in many markets. Automated tools find about a third of issues; the rest need structured manual checks.

## When to use
Use for every user-facing page and component, and especially public, transactional and government-facing services.

## Inputs
Pages and components, the main user journeys and the target level (WCAG 2.2 AA unless stated).

## Method
1. Run an automated axe-core scan on each page and state; fail on serious and critical violations.
2. Keyboard: complete each journey using only the keyboard (see Keyboard and Focus Testing).
3. Screen reader: check names, roles, states and announcements on key components (see Screen Reader and ARIA Validation).
4. Visual: contrast, text resize to 200%, reflow at 320 CSS pixels without horizontal scrolling, no information by colour alone.
5. Forms and errors: labels, instructions, error identification and suggestions (see Accessible Forms and Contrast).
6. WCAG 2.2 additions: focus not obscured, target size minimum, dragging alternatives, consistent help, redundant entry, accessible authentication.
7. Record each finding with the success criterion number, impact and the affected users.

## Techniques
- Automated scanning plus manual criteria checks.
- Journey-based testing with assistive technology.
- Success-criterion mapping.

## Standards
WCAG 2.2 Level AA is the common legal and contractual target; EN 301 549 and Section 508 reference it.

## Tools
axe-core through Playwright, Lighthouse accessibility audits; manual checks with NVDA, VoiceOver or TalkBack.

## Output
Accessibility scenarios per journey; test cases cite success criteria (for example 1.4.3 Contrast, 2.1.1 Keyboard); scripts include an axe scan step.

## Quality checks
- Automated and manual checks are both planned.
- Findings cite success criteria.
- WCAG 2.2 new criteria are included.

## Error handling
If axe-core is not available on the platform, provide the scan code and state it has not been run.

## Security
No special concerns.

## Limitations
Passing automated checks is not conformance; claims of conformance need a full audit.

## Example
Checkout: axe scan passes; keyboard user can reach and operate the pay button; error "Card number is incomplete" is announced and linked to the field (3.3.1, 4.1.3).

## Anti-patterns
- Declaring compliance from an automated score.
- Testing accessibility only at the end.
- Fixing ARIA attributes while the native HTML is wrong.
