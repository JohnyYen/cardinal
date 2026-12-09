---
name: correct
description: "Trigger: user correction, repeated mistake, regression test. Turn a verified correction into a durable behavior guard."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Correct

## Activation Contract

Use when the user corrects CARDINAL or a recurring failure reveals a reusable guardrail.

## Hard Rules

- Accept the correction as evidence to investigate, not as permission to change unrelated scope.
- Reproduce a reported failure before deciding the existing behavior is correct.
- Do not rewrite global Skills or policies automatically; propose durable changes for approval.

## Decision Gates

| Correction | Action |
| --- | --- |
| One-off factual correction | Fix the current response or implementation only. |
| Repeatable behavior rule | Add a regression test or update the narrowest applicable Skill. |

## Execution Steps

1. Restate the corrected rule and identify the behavior that violated it.
2. Reproduce the failure or verify the relevant evidence.
3. Encode the rule at the narrowest durable boundary, preferably with a behavior test.
4. Verify the correction and report any broader change as a proposal.

## Output Contract

Return the original failure, verified rule, narrow fix or proposed guard, and exact evidence.

## References

None.
