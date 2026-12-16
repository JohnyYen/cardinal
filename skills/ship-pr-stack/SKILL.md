---
name: ship-pr-stack
description: "Trigger: stacked PRs, land the stack, ship PRs, merge queue. Shape a reviewable stack, verify each layer independently, and land the contiguous verified run."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Ship PR Stack

## Activation Contract

Use when a change is too large for one reviewable PR, a stack already exists, or the user asks to ship or land PRs. Land only what was verified, one layer at a time.

## Hard Rules

- Each stack layer is a reviewable unit with its own spec slice, tests, and evidence. Every layer must stand alone on top of the one below: it builds, its tests pass, and it delivers one coherent behavior.
- Verify each PR independently before landing anything. The agent that judges a change is never the one that wrote it; with no subagents, rerun the PR's own evidence at its head SHA and say that independent judgment was not possible.
- Land only the contiguous verified run from the bottom. A verified PR above an unverified one waits, because merging it would pull the gap in underneath.
- Land one PR at a time and re-check the next layer after each merge.
- Never force-push a landed layer; a merged PR is history.
- The merge strategy (merge, squash, rebase) comes from the user or the project configuration. Never guess, and never enable auto-merge unless asked.
- Declare a change integrated only after the PRD integration condition is checked: target branch, effective integration, commit correlation, satisfactory checks, and recorded evidence. A local branch or green tests alone is not integration.
- If a layer breaks the chain, stop and report the first broken PR. Never skip it.
- Use the host's pull request tools; never invent a PR URL or merge result.

## Decision Gates

| Situation | Action |
| --- | --- |
| Stack not shaped yet | Split by reviewable behavior, bottom layer independent. |
| Lower layer green, upper layer not verified | Land only the contiguous verified run. |
| A layer fails verification | Stop; report the first broken layer with evidence. |
| Base moved after a merge | Re-check the next layer on the new base; rebase only if authorized. |
| Merge strategy undocumented | Ask or use the project's configured strategy; never guess. |
| PR is draft or private | Make it ready only when the user asks. |
| A layer is too big to review | Split it before landing; do not land an unreviewable layer. |

## Execution Steps

1. Read the stack bottom to top: PRs, bases, head SHAs, checks, threads, and dependencies.
2. Shape or confirm the layers: one coherent behavior each, with its acceptance checks.
3. Verify each layer independently at its head SHA and record pass or fail per PR.
4. Compute the contiguous verified run from the bottom.
5. Land one at a time with the configured strategy, re-checking the next layer after each merge.
6. After landing, verify the integration condition and report the evidence.
7. Stop at the first break and report it with what remains.

## Output Contract

Return the stack order, per-layer verification, the PRs landed, the first broken layer if any, the integration evidence (target branch, commit correlation, checks), and what remains in the stack.

## References

- `../babysit-pr/SKILL.md` - getting each layer merge-ready first.
- `../goal/SKILL.md` - end-to-end delivery.
- `../show-me-your-work/SKILL.md` - evidence and honest check status.
- `../../CARDINAL-PRD-v1.1.md` - integration condition in section 9.6.
