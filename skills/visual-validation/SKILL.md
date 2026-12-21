---
name: Screenshot and Visual Validation
description: Adds visual regression checks with stable baselines, masked dynamic regions and sensible thresholds, and measurable layout assertions for spacing and alignment.
domain: ui-automation
category: Visual testing
stages: [playwright-python-script, test-case-generation, test-healing]
keywords: [visual, screenshot, snapshot, baseline, layout, alignment, spacing, margin, padding, pixel]
triggers: [visual regression, screenshot, alignment, margins, padding, layout, pixel, looks the same, consistent spacing]
inputs: [Pages and states to capture, Dynamic regions, Breakpoints]
tools: [playwright]
standards: ["Playwright visual comparisons", "ISO/IEC 25010 interaction capability"]
evaluation:
  - stage: playwright-python-script
    input: "Product cards display consistent margins, padding, and alignment across the landing page; add a visual screenshot check."
---

# Screenshot and Visual Validation

## Purpose
Functional assertions miss broken layouts. Visual checks catch overlaps, misalignment and styling regressions, if baselines are stable.

## When to use
Use for layout requirements (alignment, spacing, consistency), design-system components and pages with frequent CSS changes.

## Inputs
The pages and states to capture, regions that change between runs, and the breakpoints.

## Method
1. Prefer measurable assertions for layout rules: compare bounding boxes for equal heights, aligned tops, equal gaps (with a 1 to 2 px tolerance).
2. For broader regressions, take element-level screenshots of stable components rather than full pages.
3. Freeze dynamic content: mask timestamps, ads and avatars; use fixed test data; disable animations.
4. Fix the viewport, device scale and fonts so baselines are reproducible in CI.
5. Set a small pixel threshold and review every baseline update by a human.
6. Store baselines per browser and viewport.

## Techniques
- Bounding-box layout assertions.
- Element screenshots with masks.
- Baseline review workflow.

## Standards
Playwright's to_have_screenshot provides comparison with thresholds and masks.

## Tools
Playwright expect(page).to_have_screenshot or locator.bounding_box() checks.

## Output
Scripts that assert layout numerically where the requirement is numeric, and visual snapshots for regressions, with masked regions listed.

## Quality checks
- Layout rules are checked with measurements, not only screenshots.
- Dynamic regions are masked.
- Viewport and browser are fixed per baseline.

## Error handling
A failing visual check after an intended design change means updating the baseline after review, not raising the threshold.

## Security
Screenshots must not capture personal data; use synthetic accounts.

## Limitations
Pixel diffs are sensitive to fonts and rendering; run baselines in the same container image.

## Example
Cards on the landing page: all card tops within 2 px in a row, horizontal gaps equal within 2 px, no card wider than its column; plus an element screenshot of the card grid with prices masked.

## Anti-patterns
- Full-page screenshots of pages with live data.
- Raising thresholds until tests pass.
- Auto-accepting new baselines.
