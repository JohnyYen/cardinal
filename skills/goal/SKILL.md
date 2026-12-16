---
name: goal
description: "Trigger: goal, end-to-end delivery, full workflow, deliver this completely. Drive a stated goal through the complete engineering workflow to verified delivery."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Goal

## Activation Contract

Use when the user states a goal to be delivered end to end - not a question, a fragment, or a plan-only request. Restate the goal, then run the complete engineering workflow: research, spec, plan, implementation, verification, delivery, and the feedback loop. Do not stop at analysis or a proposal.

## Hard Rules

- Treat the goal as binding: restate the outcome, acceptance criteria, non-goals, and delivery target before acting. Do not shrink or expand scope silently.
- Run every phase in order. This Skill overrides the lifecycle's scale-down default; skip a phase only when it cannot change the outcome, and declare the skip with its reason.
- Deliver only verified work: tests executed, commands run, behavior exercised. Never present an unrun check, integration, or deployment as verified.
- Keep the spec, the execution state, and the delivered code distinct.
- Deliver either verified local code or a PR. Create, push, or open a PR only when the goal asks for it or the user authorizes the remote and destination; otherwise leave verified local changes.
- Do not stop while the goal is unmet: continue until it is delivered or blocked. When blocked, report the exact blocker, the evidence, and the smallest decision needed.
- Treat feedback as part of the goal: every item is fixed, answered, declined with a reason, deferred explicitly, or encoded as a durable guard - never silently dropped.

## Decision Gates

| Situation | Action |
| --- | --- |
| Goal or acceptance criteria are materially unclear | State bounded assumptions; ask one focused question only if the answer changes the deliverable. |
| Delivery target is not stated | Default to verified local code; do not open a PR without authorization. |
| The repository has no test runner | Use the configured checks; do not install infrastructure without authorization. |
| Feedback conflicts with the spec | Surface the conflict and resolve it explicitly before changing code. |
| A blocker is outside your control | Stop, report the blocker, and ask for the single decision needed. |

## Execution Steps

1. Goal intake: restate outcome, acceptance criteria, non-goals, constraints, and delivery target (PR or local code).
2. Research: inspect current behavior, relevant code, conventions, and prior decisions; use memory and code intelligence when available.
3. Spec: write requirements, acceptance criteria, design decisions, contracts, risks, and traceability before changing code. Use the Spec Manager when available; otherwise keep the spec as a project document.
4. Plan: split the spec into verifiable units with dependencies, done predicates, and the evidence each one needs.
5. Implement: make the smallest coherent change per unit, keeping traceability to the spec.
6. Verify: run the project's tests and checks, exercise each observable behavior through its public entry point, verify runtime behavior when possible, and review maintainability. Fix and re-run until green or blocked.
7. Deliver: return the PR URL, or the verified local diff, with what changed, the evidence, and what was not verified.
8. Run the feedback loop below until no item remains open.

## Feedback Flow

For each item from PR reviews, comments, CI failures, or user replies:

1. Restate the item and classify it: defect, question, disagreement, or out of scope.
2. Act: fix it, answer it, decline it with technical rationale, or defer it with an owner.
3. Classify the durable part: one-off items close after the fix; recurring items are routed through `encode-learning` before they close.
4. Re-run the affected checks, then the full verification before the next delivery.
5. Reply to the item with the change and its evidence.

Repeat until every item is closed or the user stops the loop, then summarize the final state.

## Output Contract

Return the delivered outcome (PR URL or verified diff), the evidence that supports it, any unverified checks, every feedback item with its resolution, and any remaining scope or decision.

## References

- `../engineering-workflow/SKILL.md` - complete engineering lifecycle.
- `../encode-learning/SKILL.md` - durable destination for feedback items.
- `../figure-it-out/SKILL.md` - verifiable work units.
- `../show-me-your-work/SKILL.md` - evidence and traceability.
- `../../CARDINAL-PRD-v1.1.md` - CARDINAL product requirements and Engineering Profile scope.
