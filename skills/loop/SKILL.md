---
name: loop
description: "Trigger: loop, repeat, iterate until, run it N times. Repeat a prompt, Skill, or command until the count, condition, or cancellation stops it."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Loop

## Activation Contract

Use when the user asks to run the same instruction more than once: a fixed number of times, until an observable condition holds, or until they cancel. The body can be a prompt, a Skill, a command, or a tool sequence. Establish the loop contract first, then iterate.

## Hard Rules

- Never start a loop without a stop rule: a count, a checkable condition, or explicit manual cancellation. If none is given, ask one focused question and stop.
- Execute the body exactly as given. Do not rewrite, "improve", or silently expand it between iterations.
- Evaluate the stop condition from observed state, not from the body's own claim that it is done.
- Pre-check the condition before iteration 1; if it already holds, run zero iterations and report that.
- A loop never amplifies permissions: pushes, deployments, payments, and external side effects still need the authorization a single run would need, for the same scope and destination.
- Stop on no progress: if two consecutive iterations leave the condition unchanged and produce no new evidence, stop and report instead of spinning.
- Cancellation wins: check it before each iteration and never start another one after the user cancels.
- Record every iteration: number, body result, condition status, and evidence.

## Decision Gates

| Situation | Action |
| --- | --- |
| No count or condition is given | Ask for one stop rule; do not start. |
| The condition cannot be observed directly | Ask how to check it, or propose the closest observable proxy and confirm. |
| The condition is already true | Skip the loop and report zero iterations. |
| Two iterations without progress | Stop, report the stuck state, and ask for the next decision. |
| The user cancels mid-loop | Do not start another iteration; report where it stopped. |
| The body has irreversible side effects | Confirm scope and destination once before iteration 1; the loop reuses that authorization only within it. |
| The count is large or each iteration is expensive | State the bound and expected cost before starting; proceed unless the user narrows it. |

## Execution Steps

1. Write the loop contract: body, stop rule (count / condition / cancellation), how the condition is checked, and whether iterations share context.
2. Pre-check the condition; if true, stop with zero iterations.
3. For each iteration: announce its number, execute the body, record the result, evaluate the condition, check for cancellation.
4. Stop when the count is reached, the condition holds, the user cancels, or no progress is detected.
5. Report the ledger and the final state.

## Output Contract

Return the loop contract, the per-iteration ledger (number, result, condition status, evidence), the reason the loop stopped, and any remaining work or decision.

## References

- `../show-me-your-work/SKILL.md` - evidence and traceability.
- `../goal/SKILL.md` - when an iteration is an end-to-end delivery.
- `../../CARDINAL-PRD-v1.1.md` - CARDINAL product requirements and Engineering Profile scope.
