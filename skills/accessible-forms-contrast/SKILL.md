---
name: Accessible Forms, Contrast and Responsive Accessibility
description: Checks form labels, instructions, error identification and suggestions, colour contrast, non-colour cues, text resize, reflow and target size.
domain: accessibility
category: Accessibility
stages: [test-case-generation, test-case-review, playwright-python-script]
keywords: [contrast, colour, color, label, error, instructions, resize, reflow, zoom, target, form]
triggers: [colour contrast, color contrast, error message, required field, zoom, 200%, reflow, mobile accessibility, touch target]
dependsOn: [wcag-accessibility-testing]
inputs: [Forms and fields, Colour palette, Breakpoints]
tools: [axe-core, playwright, lighthouse]
standards: ["WCAG 2.2 Level AA (1.3.5, 1.4.1, 1.4.3, 1.4.4, 1.4.10, 1.4.11, 2.5.8, 3.3.1 to 3.3.3, 3.3.7)"]
evaluation:
  - stage: test-case-generation
    input: "Check the colour contrast of the error message, required field labels, and that the form works at 200% zoom on mobile."
---

# Accessible Forms, Contrast and Responsive Accessibility

## Purpose
Forms are where users with disabilities most often get stuck: missing labels, colour-only errors, low contrast and layouts that break when zoomed.

## When to use
Use for any form, any design with coloured status indicators, and responsive layouts.

## Inputs
The forms and fields, the colour palette and the breakpoints.

## Method
1. Each field has a visible label linked programmatically; required fields say so in text, not only with colour or an asterisk without explanation.
2. Input purpose attributes (autocomplete) for personal data fields (1.3.5).
3. Errors: identified in text, linked to the field, with a suggestion how to fix (3.3.1, 3.3.3); do not ask for the same data twice (3.3.7).
4. Contrast: text at least 4.5:1 (3:1 for large text); UI components and focus indicators at least 3:1 (1.4.3, 1.4.11).
5. No information by colour alone (1.4.1).
6. Resize text to 200% and reflow at 320 CSS pixels without loss of content or horizontal scrolling (1.4.4, 1.4.10).
7. Target size at least 24 by 24 CSS pixels or enough spacing (2.5.8).

## Techniques
- Form error walk-through.
- Contrast measurement.
- Zoom and reflow checks.

## Standards
The WCAG 2.2 success criteria listed in the frontmatter.

## Tools
axe-core and Lighthouse for contrast and labels; Playwright with viewport and zoom emulation.

## Output
Test cases citing the criterion, with measured values where relevant (contrast ratios, target sizes).

## Quality checks
- Errors are checked for text, association and suggestion.
- Contrast values are numeric.
- Reflow is tested at 320 CSS pixels.

## Error handling
If design tokens are unknown, measure from the rendered page.

## Security
No special concerns.

## Limitations
Contrast on images and gradients needs manual judgement.

## Example
Red error text #E57373 on white measures 2.9:1, below 4.5:1; propose #C62828 (5.6:1) and add an error icon with text.

## Anti-patterns
- Placeholder text used as the only label.
- Errors shown only as a red border.
- Testing only at desktop zoom.
