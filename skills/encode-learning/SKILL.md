---
name: encode-learning
description: "Trigger: repeated correction, durable lesson, guard or memory. Route a verified learning to the hardest enforceable destination."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Encode Learning

## Activation Contract

Use when a correction, failure, review comment, or retrospective produces a learning that may recur and should outlive the current task. Do not use for a one-off fix, or for a rule that is already enforced somewhere.

## Hard Rules

- Classify before routing: one-off or recurring, project or global, deterministic or judgment.
- Search for an existing guard or memory first; extend or supersede it instead of adding a parallel rule.
- Choose exactly one destination per learning: the hardest one that can actually enforce it.
- Memory may only point to a hard rule. It never replaces a test, type, lint rule, CI check, or design change.
- Prefer code and checks over prose. An AGENTS.md rule is justified only for judgment no check can encode.
- Prove a check: it must FAIL on the old behavior (RED) and PASS after the fix (GREEN), with exact commands and output.
- Never encode a workaround as a comment that legitimizes it.
- When a check covers a prose rule, remove or supersede the prose; two sources of truth drift.
- Keep project rules in the project. Global AGENTS.md, global Skills, or cross-project memory need explicit approval.
- Record the evidence next to the destination: command output, file path, or memory ID.
- Never store secrets, customer data, or speculation in memory.

## Decision Gates

| Learning | Destination (hardest first) |
| --- | --- |
| The mistake came from a representable invalid state or an easy wrong call | Code design or API change that makes it unrepresentable or impossible. |
| The behavior is deterministic and the project has a runner | Project check: regression test, lint rule, type constraint, eval case validator, or CI check. Prove RED then GREEN. |
| The judgment cannot be checked, but applies to this project | AGENTS.md rule in the project; global only with approval. |
| Future sessions need context that cannot be enforced | Engram memory at the narrowest scope, pointing to the hard rule when one exists. |
| One-off, no recurrence | No destination: fix it and close it. |
| A guard or memory already exists | Update or supersede it; do not duplicate. |
| The learning would change global configuration | Stop and ask for approval. |

Worked examples:

- Code design: a boolean `force` flag caused double deletes - replace it with `deleteOnce()` and `deleteCascade()` so the wrong call no longer type-checks.
- Project check: an off-by-one invoice date - regression test `due date is the last day of the month` that fails on the old code and passes after the fix.
- AGENTS.md rule: "Never run a destructive migration without a named backup" for judgment no check can make.
- Engram memory: "The pricing model lives in the CFO spreadsheet at spec/pricing-model" as context that points to the source of truth.

## Execution Steps

1. State the learning as one verifiable rule: wrong behavior, right behavior, and when it applies.
2. Classify it: one-off or recurring, project or global, deterministic or judgment.
3. Search the project for an existing guard (test, lint, type, CI) and memory for prior context; extend the closest one.
4. Walk the ladder from hardest to weakest and stop at the first destination that can enforce the rule.
5. Implement it: change the design, write and prove the check, write the AGENTS.md rule, or save the memory.
6. Record the evidence beside the destination and remove or supersede the weaker rule it replaces.
7. Report the destination, the evidence, and whatever remains unenforced.

## Output Contract

Return: the learning; its classification; the chosen destination with why harder destinations were rejected; the evidence (RED/GREEN commands and output, rule path, or memory ID); any superseded rule; the unenforced remainder; and any approval needed.

## References

- `references/destinations.md` - how to implement each destination, the Engram tools, and the checklist that proves each one fires.
