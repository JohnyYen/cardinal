---
name: principle-registry
description: "Trigger: engineering principles, design tradeoffs, boundary or quality decisions. Select only the principle entries relevant to the current decision."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Engineering Principle Registry

## Activation Contract

Use when a design, implementation, or quality decision benefits from an explicit Engineering Profile principle.

## Hard Rules

- Select only the one or two principles that materially affect the decision; do not load or recite the full registry.
- Tie each selected principle to a concrete constraint, invariant, or observed consequence.
- Principles guide judgment; they do not override the user's requirements or authorize scope changes.

## Decision Gates

| Situation | Action |
| --- | --- |
| A principle changes a real tradeoff | Select it and explain the practical consequence. |
| No principle changes the decision | Do not activate this Skill. |
| Principles conflict | State the conflict and resolve it from requirements and evidence. |

## Execution Steps

1. Read `references/principles.md` only when this Skill activates.
2. Match the decision to relevant principle IDs and ignore unrelated entries.
3. Translate each selected principle into one testable or observable constraint.
4. Report any conflict or unresolved product decision instead of applying a principle mechanically.

## Output Contract

Return the selected principle IDs, their concrete effect on the decision, and any conflict or evidence gap.

## References

- `references/principles.md` — concise Engineering Profile principle definitions.
