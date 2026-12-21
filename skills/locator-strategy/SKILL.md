---
name: Locator Strategy and Dynamic Elements
description: Chooses resilient locators in priority order (role, label, text, test id), handles dynamic content, frames, shadow DOM and lists, and avoids brittle CSS and XPath.
domain: ui-automation
category: Automation design
stages: [playwright-python-script, test-healing]
keywords: [locator, selector, role, testid, xpath, css, dynamic, iframe, shadow, stale, element]
triggers: [locator, selector, element not found, dynamic element, iframe, shadow dom, data-testid, strict mode violation]
inputs: [Accessibility tree or exploration log, Failed locator and error, Page structure]
tools: [playwright]
standards: ["Playwright locator best practices", "WAI-ARIA roles"]
evaluation:
  - stage: test-healing
    input: "Timeout waiting for locator: strict mode violation, the selector matched 3 elements after the dynamic element list changed."
---

# Locator Strategy and Dynamic Elements

## Purpose
Most UI test failures are locator failures. Locators based on what users see and on accessibility roles survive redesigns; positional CSS and XPath do not.

## When to use
Use when generating any script, and when healing a failure caused by a locator timeout, strict mode violation or element mismatch.

## Inputs
The accessibility tree or exploration log, the failing locator and error, and the page structure.

## Method
1. Prefer, in order: get_by_role with an accessible name, get_by_label, get_by_placeholder, get_by_text for non-interactive text, get_by_test_id where provided.
2. Use CSS only for stable attributes; avoid XPath, nth-child chains and generated class names.
3. Scope locators: find the container first (a row, a card, a dialog) then the element inside it, using filter(has_text=...).
4. For lists, locate the item by its content, not its index.
5. For frames use frame_locator; Playwright locators pierce open shadow DOM.
6. For dynamic content rely on web-first assertions (expect(locator).to_be_visible()) instead of sleeps.
7. When healing, choose the new locator from the current page state and explain why the old one broke.

## Techniques
- User-facing locator priority.
- Scoping and filtering.
- Web-first assertions for dynamic content.

## Standards
Playwright's documentation recommends user-facing and role-based locators; WAI-ARIA roles give elements stable semantics.

## Tools
Playwright locators and codegen.

## Output
Scripts use role, label or test id locators; healing proposals state the old locator, the new one and the reason.

## Quality checks
- No locator depends on position or generated class names.
- Each locator matches exactly one element.
- No fixed sleeps.

## Error handling
Strict mode violations mean the locator matched several elements: scope or filter it, never use .first blindly.

## Security
Do not select elements by values that contain personal data.

## Limitations
Poorly labelled UIs force weaker locators; recommend adding labels or test ids as a fix.

## Example
Replace page.locator("div:nth-child(3) > button.css-x1y2") with page.get_by_role("row", name="Blue mug").get_by_role("button", name="Remove").

## Anti-patterns
- Using .first to silence strict mode errors.
- time.sleep to wait for content.
- XPath copied from browser devtools.
