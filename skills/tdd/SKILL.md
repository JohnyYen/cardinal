---
name: tdd
description: "Trigger: behavior change, regression, test-first, failing test. Prove a requested rule with RED, GREEN, and refactor."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Test-Driven Development

## Activation Contract

Use for a behavior change when a relevant deterministic test runner and a clear expected result are available.

## Hard Rules

- Observe a meaningful failing test before implementing the behavior.
- Test through public interfaces and assert observable results, including errors and state changes.
- Do not claim RED or GREEN without the actual command result.
- Follow the repository's existing test conventions; do not install a new runner without authorization.

## Decision Gates

| Testability | Action |
| --- | --- |
| Deterministic behavior and runner exist | Write the smallest failing test, then implement. |
| No useful runnable test exists | State why and choose a proportionate functional or structural check. |

## Execution Steps

1. Translate one requested rule into one focused test.
2. Run it and capture the expected RED reason.
3. Implement the smallest correction and run the same test to GREEN.
4. Refactor with tests green, then run the applicable suite.

## Output Contract

Report the test command, observed RED and GREEN results, suite outcome, and any unverified behavior.

## References

None.
