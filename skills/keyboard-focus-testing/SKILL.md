---
name: Keyboard and Focus Testing
description: Verifies every function works by keyboard alone, focus order is logical, focus is visible and not obscured, dialogs trap and return focus, and there are no keyboard traps.
domain: accessibility
category: Accessibility
stages: [test-case-generation, playwright-python-script, test-scenario-design]
keywords: [keyboard, focus, tab, order, trap, dialog, modal, visible, shortcut, skip]
triggers: [keyboard, tab order, focus, modal dialog, skip link, keyboard only, focus trap]
dependsOn: [wcag-accessibility-testing]
inputs: [Journeys and interactive components, Dialogs and menus]
tools: [playwright]
standards: ["WCAG 2.2 (2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.11)", WAI-ARIA Authoring Practices]
evaluation:
  - stage: test-case-generation
    input: "Keyboard only users must be able to open the modal dialog, move through the tab order, and focus returns to the button."
---

# Keyboard and Focus Testing

## Purpose
Keyboard access is the foundation for screen reader, switch and voice users. If a control cannot be reached or operated by keyboard, many people cannot use it.

## When to use
Use for every interactive component: menus, dialogs, date pickers, carousels, drag and drop, custom selects.

## Inputs
The journeys and interactive components, including dialogs and menus.

## Method
1. Tab through each page: every interactive element is reachable, in a logical order matching the visual order.
2. Focus is always visible (2.4.7) and not hidden behind sticky headers or banners (2.4.11).
3. Operate controls: Enter and Space activate buttons; arrow keys move within composite widgets per ARIA patterns; Escape closes dialogs and menus.
4. Dialogs: focus moves into the dialog, stays inside while open, and returns to the trigger on close.
5. No keyboard traps (2.1.2); a skip link reaches main content.
6. Drag and drop has a keyboard or single-pointer alternative.

## Techniques
- Tab-order walk-through.
- ARIA pattern keyboard checks.
- Focus restoration tests.

## Standards
WCAG 2.2 success criteria 2.1.1, 2.1.2, 2.4.3, 2.4.7 and 2.4.11; WAI-ARIA Authoring Practices for widget keyboard behaviour.

## Tools
Playwright keyboard.press with focus assertions (expect(locator).to_be_focused()).

## Output
Test cases with key sequences and expected focused element after each; scripts using keyboard actions instead of clicks for these checks.

## Quality checks
- Each component's keys follow its ARIA pattern.
- Focus return is asserted for dialogs.
- Focus visibility is checked, not assumed.

## Error handling
Custom components with no ARIA pattern: define the expected keys and record the design question.

## Security
No special concerns.

## Limitations
Automation can confirm focus order but a person should confirm it makes sense.

## Example
Open "Edit address" dialog with Enter: focus on the first field; Tab cycles inside; Escape closes; focus returns to "Edit address".

## Anti-patterns
- Testing with the mouse and assuming the keyboard works.
- Removing focus outlines for style.
- Positive tabindex values to force order.
