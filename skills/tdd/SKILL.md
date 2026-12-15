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
- Confirm RED fails for the expected reason; an unrelated error is not evidence of the missing behavior.
- Test through public interfaces and assert observable results, including errors and state changes.
- Never weaken or rewrite the assertion to reach GREEN.
- Do not claim RED or GREEN without the actual command result.
- Follow the repository's existing test conventions; do not install a new runner without authorization.

## Decision Gates

| Testability | Action |
| --- | --- |
| Deterministic behavior and runner exist | Write the smallest failing test, then implement. |
| Test fails for an unrelated reason | Fix the test setup first; do not count it as RED. |
| Behavior is non-deterministic | Isolate a deterministic seam or report the limitation instead of forcing TDD. |
| No useful runnable test exists | State why and choose a proportionate functional or structural check. |

## Execution Steps

1. Translate one requested rule into one focused test.
2. Run it and confirm the failure reason matches the missing behavior.
3. Implement the smallest correction and run the same test to GREEN without touching the assertion.
4. Refactor with tests green, then run the applicable suite.

## Output Contract

Report the test command, observed RED and GREEN results, suite outcome, and any unverified behavior.

## References

None.
