---
name: reframe
description: "Trigger: reframe a problem, translate domain language, technical concepts. Clarify the problem without changing the user's intent."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Reframe

## Activation Contract

Use when a domain-level problem may benefit from a clearer technical model or terminology.

## Hard Rules

- Preserve the user's stated outcome and domain meaning.
- Distinguish a useful technical analogy from a verified system requirement.
- Do not force a fashionable pattern or abstraction onto the problem.

## Decision Gates

| Mapping | Action |
| --- | --- |
| Technical concept clarifies behavior | Explain the mapping and its limits. |
| Mapping changes scope or business meaning | Ask before treating it as a requirement. |

## Execution Steps

1. Capture the user's original framing and desired outcome.
2. Identify the underlying state, actors, boundaries, or invariants.
3. Offer the technical reframe with concrete evidence and limitations.
4. Keep both framings visible until the user accepts a change in terminology.

## Output Contract

Return the original problem, proposed technical model, evidence, and limits of the analogy.

## References

None.
