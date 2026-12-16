---
name: maintain-verification-skill
description: "Trigger: maintain verification skill, feature map drift, audit the app harness. Re-check a project verification Skill against the live app and ship only proven corrections."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Maintain Verification Skill

## Activation Contract

Use when a verification Skill exists and may have drifted from the application: after app changes, on a scheduled check when the environment supports one, or when the user asks to maintain or audit it. End in exactly one outcome.

## Hard Rules

- Read-only on product code. Never edit product source to make a check pass.
- One source reader per feature, in parallel only when the platform supports subagents and the surfaces are disjoint; otherwise sequential, and say so.
- Then one live pass drives every mapped feature through the verification Skill. Never reuse a previous run's evidence.
- End in exactly one outcome: `clean`, `changed`, or `blocked`. No partial fourth state.
- `changed` ships at most one PR, confined to the verification Skill directory plus the `verifications` and `certainty` fields of affected feature-map entries, and only when the user authorizes the remote and destination; otherwise leave the verified commits local and report the branch. Nothing else.
- A product regression found live is reported as a regression with the smallest reproduction command and, when the test surface can express it, a regression test observed failing for the expected reason. Never fix product code here; never hide it by editing the Skill or the map to match broken behavior.
- Escalate a proven deterministic finding to a constraint: route the regression test, lint rule, or type constraint into the project suite, with the live evidence kept as the proof. Evidence alone does not prevent recurrence.
- If the app cannot launch, the driver is unavailable, or a feature is unreachable, `blocked` names the exact blocker and what was tried.
- Never merge the PR; leave it merge-ready.
- Never invent coverage: a feature that could not be driven is `pending` or blocked, never passing.

## Decision Gates

| Situation | Action |
| --- | --- |
| Every feature driven with matching evidence | `clean`; ship nothing. |
| Skill drift proven (steps, selectors, commands, paths) | `changed`; one PR with corrections and their live proof. |
| Feature map drifted from the app | Correct the verification references; keep unproven product claims `pending`. |
| Product regression found live | Report it at the top with its reproduction and failing test; do not fix product code; correct the Skill only if it hid the regression. |
| Feature cannot be driven | Mark it blocked in the report; never pass it. |
| Evidence is stale (different commit or environment) | Re-capture; stale evidence is invalid. |
| More than one PR would be needed | Ship the single highest-value correction and list the rest as follow-ups. |

## Execution Steps

1. Load the verification Skill and `feature-map.yaml`; record app, commit, driver, and current evidence state.
2. Source pass: for each mapped feature, check entrypoints, flows, and expected observation against the code; collect drift candidates.
3. Live pass: run Launch and Doctor, drive every feature, capture evidence, run Cleanup, and confirm the evidence survived.
4. Compare expected vs observed and classify each feature: match, Skill drift, map drift, product regression, or blocked.
5. Correct only verification artifacts for proven drift; re-run each corrected feature live.
6. Decide the single outcome and write the report; when `changed`, open at most one PR in the allowed paths only with authorization for the remote and destination, and leave it merge-ready.
7. Report the outcome, coverage, regressions, corrections with proof, and blockers.

## Output Contract

Return exactly one outcome (`clean`, `changed`, or `blocked`), coverage counts, every product regression found with its smallest reproduction and failing test when expressible, the corrections shipped with their live proof, the PR link when changed and authorized (otherwise the local branch and commits), and the exact blockers when blocked.

## References

- `../create-verification-skill/SKILL.md` - how the verification Skill and its control entrypoint are generated.
- `../application-control/SKILL.md` - launching, driving, and evidencing the real app.
- `../feature-map/SKILL.md` - the functional index kept in sync.
- `../tdd/SKILL.md` - proving a regression with a failing test before a fix.
- `../../CARDINAL-PRD-v1.1.md` - CARDINAL product requirements and Engineering Profile scope.
