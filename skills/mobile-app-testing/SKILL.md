---
name: Mobile Application Testing
description: Plans testing of native and hybrid Android and iOS apps across devices and OS versions, covering gestures, permissions, lifecycle, notifications, deep links and store builds.
domain: mobile
category: Mobile testing
stages: [test-scenario-design, test-case-generation, requirement-analysis]
keywords: [mobile, android, ios, app, device, gesture, permission, notification, appium, emulator, tablet]
triggers: [android, ios, mobile app, iphone, push notification, app store, deep link, emulator, simulator, permissions]
inputs: [Supported devices and OS versions, App type, Features using device capabilities]
tools: [appium]
standards: ["ISTQB Mobile Application Testing", "Apple Human Interface Guidelines", "Android quality guidelines", "OWASP MASVS"]
evaluation:
  - stage: test-scenario-design
    input: "The Android and iOS mobile app sends a push notification and opens a deep link to the order screen; camera permissions are required."
---

# Mobile Application Testing

## Purpose
Mobile apps run on many devices, versions and conditions, and are interrupted constantly. Testing must cover the device-specific behaviour web tests never see.

## When to use
Use for native, hybrid or cross-platform mobile apps and mobile-specific features.

## Inputs
Supported devices and OS versions, the app type and features that use device capabilities.

## Method
1. Device matrix from analytics: OS versions, screen sizes, manufacturers; use pairwise to reduce it, and real devices for top models.
2. Lifecycle: backgrounding, termination by the OS, restoring state, incoming calls, low memory.
3. Permissions: grant, deny, deny permanently, revoke in settings while the app runs.
4. Gestures and input: tap, swipe, long press, pinch, keyboard types per field, orientation changes.
5. Notifications and deep links: delivery when foreground, background and killed; links open the right screen with the right data, including when signed out.
6. Installation: fresh install, upgrade from the previous version with data migration, uninstall.
7. Mobile security basics from MASVS: secure storage of tokens, no sensitive data in logs or screenshots of the app switcher.

## Techniques
- Device matrix with pairwise reduction.
- Interruption testing.
- Upgrade path testing.

## Standards
ISTQB Mobile Application Testing; platform guidelines from Apple and Google; OWASP MASVS for mobile security requirements.

## Tools
Appium for automation across Android and iOS when available; emulators and simulators for breadth, real devices for confidence.

## Output
Scenarios per capability and interruption; test cases list device and OS conditions and expected behaviour.

## Quality checks
- The device matrix is justified by usage data or policy.
- Interruptions and permission denials are covered.
- Upgrade paths are tested, not only fresh installs.

## Error handling
If Appium is not available, deliver manual test cases and state that automation was not run.

## Security
Use test accounts; check that tokens are in the platform keystore, not plain storage.

## Limitations
Emulators miss hardware and manufacturer quirks.

## Example
Deep link to order 123 while the app is killed and the user signed out: sign-in screen, then the order screen after sign-in.

## Anti-patterns
- Testing only on the newest flagship phone.
- Ignoring OS permission dialogs in automation.
- Only fresh installs, never upgrades.
