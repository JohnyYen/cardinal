---
name: why
description: "Trigger: why does this happen, root cause, behavior explanation. Explain causes and distinguish evidence from hypotheses."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Why

## Activation Contract

Use when the user asks why a behavior, error, regression, or design outcome occurs.

## Hard Rules

- Do not present correlation or a plausible guess as a proven cause.
- Trace the causal path from input or state to the observed result.
- Label unverified explanations as hypotheses and identify evidence needed to confirm them.

## Decision Gates

| Evidence state | Action |
| --- | --- |
| Cause is directly reproduced or traced | Explain the causal chain with sources. |
| Several causes remain plausible | Rank hypotheses and name the discriminating check. |

## Execution Steps

1. Capture the exact symptom, inputs, and environment facts supplied.
2. Reproduce the behavior when safe and inspect the relevant code path.
3. Separate root cause, contributing conditions, and unrelated observations.
4. Recommend the smallest verification or correction that resolves uncertainty.

## Output Contract

Return the evidenced cause, supporting path or observations, remaining hypotheses, and the next check if needed.

## References

None.
