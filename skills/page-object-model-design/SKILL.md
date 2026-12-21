---
name: Page Object Model Design
description: Structures UI automation into page and component objects that expose user intentions, hide locators and keep tests readable and cheap to maintain.
domain: ui-automation
category: Automation design
stages: [playwright-python-script, test-healing]
keywords: [page, object, pom, component, encapsulation, maintainable, reuse, abstraction]
triggers: [page object, page objects, component object, reusable steps, maintainable automation]
inputs: [Pages and components in the flow, Existing page objects, Test case steps]
tools: [playwright, pytest]
standards: ["Page Object pattern", "ISTQB Test Automation Engineer (layered architecture)"]
evaluation:
  - stage: playwright-python-script
    input: "Generate the script with page objects and reusable component objects for the header and cart."
---

# Page Object Model Design

## Purpose
When a locator changes, it should change in one place. Page objects give tests a vocabulary of user actions and keep selectors out of test logic.

## When to use
Use for every generated or healed Playwright script that touches more than one page or repeats interactions.

## Inputs
The pages and components in the flow, existing page objects, and the test case steps.

## Method
1. One class per page and per reusable component (header, cart drawer, date picker).
2. Expose methods named after user intent (add_to_cart, sign_in_as) that return the next page object when navigation happens.
3. Keep locators private to the object; define them once as attributes built with role- or label-based locators.
4. Keep assertions in tests, except small state queries the page exposes (is_error_visible, total_text).
5. Do not put waits in tests; rely on Playwright auto-waiting and web-first assertions.
6. Reuse existing objects before creating new ones; extend rather than duplicate.

## Techniques
- Page and component objects.
- Fluent navigation (methods return the next page).
- Separation of test intent from interaction details.

## Standards
The page object pattern is the standard structure for UI automation; ISTQB Test Automation Engineer describes layered automation architectures.

## Tools
Playwright for Python with pytest fixtures providing pages.

## Output
Scripts with page classes at the top (or in a shared module) and short tests that read like the test case.

## Quality checks
- Tests contain no raw selectors.
- Method names describe user intent.
- No sleeps or manual waits.
- Each locator is defined once.

## Error handling
If the flow touches a page with no stable structure yet, start with a minimal object and note the locators that need test ids.

## Security
Credentials come from environment variables or fixtures, never from page objects.

## Limitations
Over-abstracted objects slow people down; keep them thin.

## Example
CartPage.add_item("Blue mug").checkout() returns CheckoutPage; the test asserts the checkout total.

## Anti-patterns
- One huge object for the whole app.
- Assertions hidden inside page methods.
- Copy-pasted locators in several objects.
