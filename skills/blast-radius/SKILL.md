---
name: blast-radius
description: "Trigger: shared helper change, contract change, cross-module impact, risky edit. Trace affected callers and verification boundaries."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Blast Radius

## Activation Contract

Use as an internal Engineering Profile mechanism when a change touches shared behavior, consumed contracts, persisted state, or broad call paths.

## Hard Rules

- Ground impact claims in actual callers, dependencies, and observable behavior.
- Separate confirmed impact from plausible but unverified reach.
- Treat published interfaces, persisted formats, and cross-process consumers as public contracts until proven otherwise.
- Do not expand scope into unrelated refactors; recommend the smallest safe boundary.

## Decision Gates

| Change shape | Examine |
| --- | --- |
| Local behavior | Direct callers, input/output effects, and focused regression tests. |
| Shared contract or persisted state | All known consumers, compatibility, recovery, and migration implications. |
| Published interface or persisted data | Compatibility, migration, and rollback needs. |
| Dependency unavailable | Continue with native tools and mark the graph incomplete. |

## Execution Steps

1. Start from the changed entry point, symbol, or data contract.
2. Trace callers, dependent modules, data writes, and user-visible outputs.
3. Rank affected paths by likelihood and consequence.
4. Map each confirmed path to the smallest verification needed.
5. Check existing coverage for affected paths and add the missing regression before or with the change.

## Output Contract

Return affected components, evidence, risk boundary, unverified paths, required regression checks, and migration or rollback implications.

## References

None.
