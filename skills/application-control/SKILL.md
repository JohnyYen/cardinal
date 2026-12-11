---
name: application-control
description: "Trigger: app control, browser automation, CLI/TUI, observe app, verify behavior. Drive and evidence real application sessions."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Application Control

## Activation Contract

Use when a task needs to launch, observe, interact with, verify, or capture evidence from a running application or command-line process.

## Hard Rules

- Use the common capabilities only as far as the target supports them: discover, launch, connect, observe, navigate, interact, verify, capture evidence, and cleanup.
- UI/Browser control requires an injected browser driver. If none is available, report `DRIVER_UNAVAILABLE` and continue with another verified method.
- Desktop and Mobile adapters are not implemented; state that limitation instead of simulating them.
- Bound every CLI/TUI process with a timeout, capture exit state, and clean up the session.
- Treat screenshots, transcripts, and observations as evidence; never claim a behavior passed without an observed result.
- Feature Map identifies functionality; Application Control executes and verifies it. Do not duplicate the Map.
- Launch only local project commands or explicitly requested targets; do not open external pages or services without user intent.

## Decision Gates

| Target | Action |
| --- | --- |
| CLI/TUI | Use the bounded local-process adapter; observe output and exit code. |
| UI/Browser with a driver | Use the browser adapter for navigate, interact, screenshot, and cleanup. |
| UI/Browser without a driver | Report unavailability; do not invent browser evidence. |
| Desktop/Mobile | Report unsupported for this MVP. |

## Execution Steps

1. Discover available targets and their capabilities.
2. Launch or connect a session with an explicit, bounded scope.
3. Observe the current state before interacting.
4. Navigate or interact one step at a time.
5. Verify an explicit expected observation.
6. Capture evidence and clean up the session.

## Output Contract

Return the target, session, operations attempted, observed output or evidence, verification result, and any unsupported or unverified capability.

## References

- `../../CARDINAL-PRD-v1.1.md` — Application Control requirements in §13 and testing in §19.7.
