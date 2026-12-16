---
name: maintain-formal-verification-skill
description: "Trigger: maintain formal verification, stale model, proof drift. Update a project formal check from the code, rerun it, and classify each failure as drift or real bug."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Maintain Formal Verification Skill

## Activation Contract

Use after code covered by a formal check changes, when a check fails after a merge or refactor, or on a periodic audit. Update the verification from the code, rerun it, and classify every failure.

## Hard Rules

- Update the verification from the code, never the code from the verification. Do not edit product code.
- Never weaken the property to make it pass. If it no longer makes sense, report it and propose retirement; do not silently delete it.
- Rerun every check after updating. Show that each updated check still fails on its broken variant, or the check has lost its teeth.
- Classify every failure with evidence: drift in the verification (stale model, harness, or mapping) or a real bug in the code. Reproduce a counterexample in the real code before calling it a bug: the model proves the bound, the reproduction proves the bug. Never guess.
- Escalate a proven real bug to a constraint: a regression test, lint rule, or type constraint in the project suite, with the formal artifact kept as the proof. Evidence alone does not prevent recurrence.
- If the covered code changed and the model no longer maps, mark the check stale and report it instead of passing.
- Record the new matching commit after a successful run.
- End in exactly one outcome: `clean`, `changed`, or `blocked`, with real bugs reported separately and prominently.
- Ship at most one PR, confined to the formal Skill directory, only when the user authorizes the remote and destination; otherwise leave the verified commits local and report the branch. Never merge it.
- If the checker or prover is unavailable, the outcome is `blocked`, naming the exact missing tool.
- A bounded check passes only within its bound; say the bound every time.

## Decision Gates

| Situation | Action |
| --- | --- |
| Code changed, model still valid | Rerun, record the commit, `clean`. |
| Model or harness drifted | Update it to match the code, rerun, show it can fail, `changed`. |
| Counterexample is real | Reproduce it in code, report the bug, and do not touch the check to make it pass. |
| Counterexample is a modeling error | Fix the model, keep the property. |
| Property no longer meaningful | Report and propose retirement. |
| Tool unavailable | `blocked` with the tool name. |
| More than one correction needed | Ship the highest-value one and list the rest as follow-ups. |

## Execution Steps

1. Load the formal Skill: property, tool, bounds, coverage, and last matching commit.
2. Diff the covered code since that commit.
3. Update the model or harness to match the code, keeping the property as stated.
4. Rerun and compare with the previous result.
5. Classify each failure as drift or real bug with concrete evidence; reproduce a counterexample in the real code before calling it a bug.
6. Fix drift only; rerun; confirm the broken variant still fails.
7. Record the new commit, decide the single outcome, and open at most one PR when `changed` and the remote and destination are authorized.
8. Report outcome, bugs, evidence, bounds, and blockers.

## Output Contract

Return exactly one outcome (`clean`, `changed`, or `blocked`), per-check results (property, tool, bound, result, classification, evidence), every real bug found with its reproduction, the PR link when changed and authorized (otherwise the local branch and commits), the updated coverage commit, and exact blockers.

## References

- `../create-formal-verification-skill/SKILL.md` - how the formal Skill and its property were created.
- `../statechart/SKILL.md` - reviewing the model's states and counterexamples.
- `../show-me-your-work/SKILL.md` - evidence and honest check status.
- `../tdd/SKILL.md` - turning a reproduced defect into a failing regression test.
- `../../CARDINAL-PRD-v1.1.md` - CARDINAL product requirements and Engineering Profile scope.
