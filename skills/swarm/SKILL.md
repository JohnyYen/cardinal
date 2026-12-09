---
name: swarm
description: "Trigger: parallel independent work, several bounded subtasks, disjoint edit surfaces. Plan safe delegation boundaries."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Swarm

## Activation Contract

Use when a change contains multiple independent work units that can proceed without shared-file conflicts.

## Hard Rules

- Do not parallelize dependent tasks or work that shares an edit surface.
- Give each worker one bounded outcome, exact allowed paths, acceptance checks, and required context.
- The parent owns integration, shared files, Git state, and final verification.
- Do not spawn workers unless the runtime and current task policy authorize delegation.

## Decision Gates

| Work shape | Action |
| --- | --- |
| One behavior or serial dependency chain | Keep work in one thread and proceed sequentially. |
| Independent units with disjoint files | Define boundaries, owners, and a final seam check. |

## Execution Steps

1. Map dependencies and shared state before splitting work.
2. Identify disjoint units and define one owner per file.
3. Specify how results, tests, and failures return to the parent.
4. Reconcile integration points and run the authorized end-to-end checks.

## Output Contract

Return the candidate work units, dependencies, ownership boundaries, integration risks, and verification plan.

## References

None.
