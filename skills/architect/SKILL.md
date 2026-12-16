---
name: architect
description: "Trigger: architecture, technical design, module boundaries, integration choices. Design a solution from requirements and constraints."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Architect

## Activation Contract

Use when a software change needs explicit architecture, component boundaries, data contracts, or integration design.

## Hard Rules

- Derive the design from approved requirements and current repository evidence.
- Do not introduce layers, dependencies, or abstractions without a concrete need.
- Keep domain and policy logic independent of runtime details; isolate integrations behind explicit boundaries.
- Leave unresolved product choices visible instead of hiding them in implementation details.

## Decision Gates

| Constraint | Design response |
| --- | --- |
| Requirements are missing or not approved | Propose the missing requirements or ask for approval first; do not design against guesses. |
| Runtime-specific behavior | Place it behind a runtime adapter or port. |
| Persisted data or external side effect | Define recovery, ownership, and verification before implementation. |
| Multiple viable designs | Compare consequences and recommend one with its assumptions. |

## Execution Steps

1. Map requirements, quality attributes, and existing boundaries.
2. Identify domain concepts, ports, adapters, and ownership of state.
3. Compare only materially different alternatives.
4. Describe contracts, failure behavior, and verification evidence.

## Output Contract

Return the recommended design, component responsibilities, key contracts, tradeoffs, assumptions, and deferred decisions.

## References

None.
