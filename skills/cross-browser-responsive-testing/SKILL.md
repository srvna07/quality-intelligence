---
name: Cross-Browser and Responsive Testing
description: Plans compatibility testing across browsers, engines, viewports and input methods, focusing on layout, behaviour and features that differ between them.
domain: functional
category: Compatibility testing
stages: [test-scenario-design, test-case-generation, playwright-python-script]
keywords: [browser, chrome, firefox, safari, edge, webkit, responsive, viewport, mobile, tablet, layout, compatibility]
triggers: [all browsers, safari, firefox, responsive, mobile view, tablet, desktop viewport, screen sizes, breakpoint, alignment]
inputs: [Supported browser and device list, Layouts and breakpoints, Features with browser differences]
tools: [playwright, lighthouse]
standards: ["ISO/IEC 25010 (compatibility, flexibility)", "ISTQB compatibility testing"]
evaluation:
  - stage: test-scenario-design
    input: "Landing page sections must display in proper alignment on desktop viewport, tablet and mobile view in Safari and Firefox."
  - stage: playwright-python-script
    input: "Product cards display consistent margins, padding, and alignment across the landing page at each breakpoint."
---

# Cross-Browser and Responsive Testing

## Purpose
The same page can break in one engine or at one width. Compatibility testing targets the differences instead of repeating every test everywhere.

## When to use
Use for public web pages, layout changes, new CSS or browser APIs, and features used on phones and tablets.

## Inputs
The supported browser and device list, the breakpoints and any features known to differ (date pickers, file upload, clipboard).

## Method
1. Build the matrix from analytics and the support policy: engines (Chromium, Firefox, WebKit), and viewports per breakpoint.
2. Pick tests that are layout or engine sensitive; run the rest on one engine.
3. Check layout at each breakpoint: no overlap, no horizontal scroll, readable text, tap targets at least 24 by 24 CSS pixels.
4. Check input differences: touch versus mouse, virtual keyboard covering inputs, orientation changes.
5. Use pairwise to reduce browser, viewport and locale combinations.
6. Compare screenshots per breakpoint against approved baselines for visual regressions.

## Techniques
- Risk-based browser matrix.
- Breakpoint walk-through.
- Visual comparison per viewport.

## Standards
ISO/IEC 25010 covers compatibility and flexibility; WCAG 2.2 adds reflow at 320 CSS pixels and target size requirements.

## Tools
Playwright projects for Chromium, Firefox and WebKit with device emulation; Lighthouse for mobile checks.

## Output
Scenarios name browsers and viewports; test cases state the layout expectation per breakpoint; scripts parameterise the browser and viewport.

## Quality checks
- Each breakpoint has at least one layout check.
- All three engines are covered for engine-sensitive features.
- Expected layouts are described measurably (alignment, no overlap), not "looks good".

## Error handling
If a browser is out of the support policy, record findings as information, not defects.

## Security
No special concerns beyond the feature under test.

## Limitations
Emulation is not a real device; confirm critical mobile flows on real devices.

## Example
Product cards: at 1280 px four per row with equal gaps; at 768 px two per row; at 375 px one per row, no horizontal scroll, prices not truncated.

## Anti-patterns
- Running the full regression suite on every browser.
- Testing only the developer's browser and width.
- Expected result "page looks fine".
