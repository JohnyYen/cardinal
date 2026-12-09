---
name: ketchup
description: "Trigger: project catch-up, repo summary, what changed, current state. Build a concise evidence-based engineering digest."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Ketchup

## Activation Contract

Use when the user needs a quick catch-up on a repository, an ongoing change, or the current engineering state.

## Hard Rules

- Use current repository evidence; do not infer recent work from memory alone.
- Keep project status, branch status, and task status distinct.
- Do not read unrelated project memories or dump the entire repository.

## Decision Gates

| Scope | Include |
| --- | --- |
| New project | Purpose, entry points, architecture, test command, and major gaps. |
| Ongoing change | Goal, completed work, verification, blockers, and next task. |

## Execution Steps

1. Inspect the active project instructions, task document, and relevant Git state.
2. Read only the files needed to confirm the current status.
3. Separate verified facts from pending checks or stale notes.
4. Summarize the minimum context needed to resume safely.

## Output Contract

Return a compact digest with current state, evidence, blockers, and the next useful action.

## References

None.
