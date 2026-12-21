---
name: Mobile Network, Offline and Performance Testing
description: Tests mobile and web behaviour on slow, unstable and offline networks, plus launch time, battery, memory and data usage.
domain: mobile
category: Mobile testing
stages: [test-scenario-design, test-case-generation]
keywords: [offline, network, slow, 3g, latency, battery, memory, startup, sync, bandwidth, connectivity]
triggers: [offline, poor connection, slow network, 3g, airplane mode, sync when online, battery, app launch time]
dependsOn: [mobile-app-testing]
inputs: [Network-dependent features, Offline requirements, Performance targets]
tools: [appium, playwright]
standards: ["ISTQB Mobile Application Testing", "Android vitals", "ISO/IEC 25010 performance efficiency"]
evaluation:
  - stage: test-scenario-design
    input: "The app must work offline in airplane mode and sync when online again; check behaviour on a slow network."
---

# Mobile Network, Offline and Performance Testing

## Purpose
Mobile users move between good, bad and no connectivity. The app must stay usable, avoid data loss and not drain the battery.

## When to use
Use for features that load or send data, offline modes, sync, and apps with startup or battery complaints.

## Inputs
Network-dependent features, offline requirements and performance targets.

## Method
1. Network profiles: fast, slow (high latency, low bandwidth), lossy, offline, and switching between them mid-action.
2. For each data action, check loading states, timeouts, retries and clear messages.
3. Offline: what is available, how changes are queued, and how conflicts are resolved on sync.
4. No duplicate submissions after reconnecting.
5. Performance: cold and warm launch time, screen render times, memory growth over a session, battery and data use in background.

## Techniques
- Network condition simulation.
- Connectivity switching mid-flow.
- Sync conflict scenarios.

## Standards
ISTQB Mobile Application Testing; Android vitals thresholds for startup and stability; ISO/IEC 25010 performance efficiency.

## Tools
Appium with network conditioning where supported; Playwright route throttling and offline mode for mobile web.

## Output
Scenarios per network profile; test cases with the condition, the action and the expected behaviour, including sync results.

## Quality checks
- Each data action is tested offline and on a slow network.
- Reconnection does not duplicate actions.
- Performance targets are numeric.

## Error handling
Without network simulation tools, define manual steps using device settings and note the limitation.

## Security
Queued offline data containing personal information is stored encrypted.

## Limitations
Simulated networks differ from real carrier networks.

## Example
Add a note offline: saved locally with "waiting to sync"; reconnect: synced once; same note edited on the web meanwhile: conflict shown with both versions.

## Anti-patterns
- Only testing on office Wi-Fi.
- Infinite spinners with no timeout.
- Silent data loss on sync conflicts.
