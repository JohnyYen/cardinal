---
name: figure-it-out
description: "Trigger: complex engineering task, dependency graph, multi-step implementation plan. Build a dynamic set of verifiable work units."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Figure It Out

## Activation Contract

Use when a request spans multiple dependent outcomes or cannot be safely resumed from one small change.

## Hard Rules

- Plan from the user's requirements, not from a fixed agent sequence.
- Give each work unit an objective, dependencies, expected result, done predicate, and evidence.
- Parallelize only independent work with disjoint edit surfaces and authorized workers.
- Keep the plan proportional; do not add phases that do not reduce risk or improve verification.

## Decision Gates

| Work shape | Plan |
| --- | --- |
| One contained behavior | Keep it as one unit. |
| Dependent deliverables | Order units by dependencies and verify each boundary. |
| Independent units | Consider parallel work only when allowed and safe. |

## Execution Steps

1. Extract requirements, constraints, non-goals, and open decisions.
2. Map dependencies and define the smallest coherent units.
3. Identify risks, approvals, and proof for each done predicate.
4. Revise the graph when evidence changes scope or invalidates a dependency.

## Output Contract

Return an ordered work graph, unit contracts, dependencies, verification evidence, and unresolved decisions.

## References

None.
