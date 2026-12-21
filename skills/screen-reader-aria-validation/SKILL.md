---
name: Screen Reader and ARIA Validation
description: Checks semantic HTML, accessible names, roles, states, landmarks, headings and live announcements so screen reader users get the same information and control.
domain: accessibility
category: Accessibility
stages: [test-case-generation, test-case-review, playwright-python-script]
keywords: [screen, reader, aria, semantic, landmark, heading, label, announce, live, role, alt]
triggers: [screen reader, aria, announced, alt text, landmark, heading structure, semantic html, voiceover, nvda]
dependsOn: [wcag-accessibility-testing]
inputs: [Components and their states, Dynamic updates, Images and icons]
tools: [axe-core, playwright]
standards: ["WCAG 2.2 (1.1.1, 1.3.1, 2.4.6, 4.1.2, 4.1.3)", WAI-ARIA 1.2, HTML Accessibility API Mappings]
evaluation:
  - stage: test-case-generation
    input: "The cart count update must be announced to screen reader users and icons need alt text and aria labels."
---

# Screen Reader and ARIA Validation

## Purpose
Screen reader users depend on what the code says, not what the page looks like. Names, roles, states and announcements must be right.

## When to use
Use for custom components, icon buttons, images, dynamic updates (toasts, counters, validation) and page structure.

## Inputs
Components and states, dynamic updates, images and icons.

## Method
1. Prefer native HTML elements; ARIA only where no native element exists (first rule of ARIA).
2. Every interactive element has an accessible name that matches its visible label (2.5.3).
3. Roles and states are correct: expanded, selected, checked, disabled, current page.
4. Images: informative images have meaningful alt text; decorative ones have empty alt.
5. Structure: one h1, logical heading levels, landmarks (header, nav, main, footer).
6. Dynamic updates: status messages use live regions and are announced without moving focus (4.1.3).
7. Verify with the accessibility tree in automation, and spot-check with a real screen reader.

## Techniques
- Accessibility tree inspection.
- Name, role, value checks.
- Live region announcement checks.

## Standards
WCAG 2.2 criteria 1.1.1, 1.3.1, 2.4.6, 4.1.2 and 4.1.3; WAI-ARIA 1.2 for roles and states.

## Tools
axe-core; Playwright role-based locators and accessibility snapshots, which fail when names and roles are missing.

## Output
Test cases with the expected accessible name, role and state for each component, and the expected announcement text for updates.

## Quality checks
- Icon-only buttons have names.
- Announcements are tested for dynamic updates.
- Native elements are recommended before ARIA fixes.

## Error handling
If a component's purpose is unclear, ask for the intended label rather than inventing one.

## Security
No special concerns.

## Limitations
Screen readers differ; test the main combinations (NVDA with Firefox or Chrome, VoiceOver with Safari).

## Example
Cart icon button: role button, name "Cart, 3 items"; after adding an item, a polite live region announces "Added Blue mug to cart".

## Anti-patterns
- role="button" on a div instead of a button.
- aria-label that contradicts the visible text.
- Announcing every keystroke in a live region.
