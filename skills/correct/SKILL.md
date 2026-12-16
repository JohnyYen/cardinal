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
- Do not generalize one correction into a broad policy; encode the narrowest rule that explains it.
- After the immediate fix, route the durable part through `encode-learning`; a repeated mistake must not stay prose only.
- Prove the new guard fails against the original behavior before trusting it.
- Do not rewrite global Skills or policies automatically; propose durable changes for approval.

## Decision Gates

| Correction | Action |
| --- | --- |
| One-off factual correction | Fix the current response or implementation only. |
| Repeatable behavior rule | Fix now, then route the durable part through `encode-learning`. |
| Guard or rule already exists | Point at it and update it; do not add a second rule. |
| Correction conflicts with a documented rule | Surface the conflict and ask which source wins. |

## Execution Steps

1. Restate the corrected rule and identify the behavior that violated it.
2. Reproduce the failure or verify the relevant evidence.
3. Fix the immediate behavior.
4. Classify the durable part and route it through `encode-learning`; the guard must fail before the fix (RED) and pass after it (GREEN).
5. Verify the correction and report any broader change as a proposal.

## Output Contract

Return the original failure, verified rule, narrow fix, the destination chosen by `encode-learning`, and exact evidence.

## References

- `../encode-learning/SKILL.md` - routes the durable part to the hardest enforceable destination.
