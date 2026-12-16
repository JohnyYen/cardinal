---
name: babysit-pr
description: "Trigger: babysit PR, CI failing, review comments, merge-ready. Drive an open pull request to merge-ready by resolving threads and checks without merging."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Babysit PR

## Activation Contract

Use when an open pull request needs to become merge-ready: conflicts, review threads, failing checks, or a stale base. The Skill ends at merge-ready; merging is a separate decision.

## Hard Rules

- Read the PR state before acting: base, head SHA, checks, threads, diff, linked issue. Never work from memory of it.
- Take blockers in order: conflicts or stale base first, then review threads, then CI.
- Never rebase or force-push on your own. A conflict or stale base is reported back with the branch that needs it; rebase or force-push only when the user explicitly authorizes it, and force-push with lease.
- Triage every thread skeptically: humans and bots file real catches and noise in the same list. A real finding gets a fix and verification; noise gets dismissed with the disproof posted on the thread. Nothing is silently ignored.
- Verify every fix before replying, and reply on each thread with the change and its evidence.
- Never merge, never enable auto-merge, never change the merge strategy unless the user asks.
- Do not poll in a loop. Use the host's PR watch or notification mechanism when available; otherwise report and ask the user to ping.
- Keep the diff clean: no unrelated changes, and each commit stays a reviewable unit.
- A failing check is diagnosed from its logs and reproduced locally. Rerun a flaky check at most once and keep the evidence.

## Decision Gates

| Situation | Action |
| --- | --- |
| Conflict or stale base | Stop, report the branch and what is needed; rebase only if authorized. |
| Review thread | Classify as real finding, question, or noise; fix, answer, or dismiss with disproof. |
| CI red | Read the logs, reproduce, fix the root cause, verify, push, rerun. |
| CI flaky | One rerun with evidence; if it persists, report it as flaky. |
| All required checks green and threads resolved | Report merge-ready and stop. |
| A reviewer asks for a scope change | Surface it as new work; do not expand the PR silently. |
| The PR targets the wrong base | Report it; retarget only if authorized. |

## Execution Steps

1. Read the PR state and build the ordered blocker list.
2. Resolve conflicts or the stale base, or report them.
3. Triage each review thread and act on it.
4. For each CI failure: logs, local reproduction, fix, verification, push, rerun.
5. Re-read the PR state and confirm the required checks pass and no thread is unresolved.
6. Report merge-ready with evidence, or the exact blockers that remain.

## Output Contract

Return the PR URL, head SHA, per-check status, every thread with its resolution (fixed, answered, dismissed with reason), any remaining blocker, and an explicit merge-ready or not-merge-ready verdict. Never claim a check passed that did not run.

## References

- `../goal/SKILL.md` - the end-to-end delivery that opens the PR.
- `../ship-pr-stack/SKILL.md` - landing the stack once it is merge-ready.
- `../show-me-your-work/SKILL.md` - evidence and honest check status.
- `../../CARDINAL-PRD-v1.1.md` - CARDINAL product requirements and Engineering Profile scope.
