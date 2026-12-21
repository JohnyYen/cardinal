---
name: skill-eval
description: "Trigger: eval a skill, skill quality, improve a skill, skill regression. Run a behavior eval of a Skill with binary criteria, with/without arms, N runs, holdout, and a keep/revise/revert verdict."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Skill Eval

## Activation Contract

Use when asked to evaluate, benchmark, compare, or improve a Skill, or to verify that a Skill edit did not regress it. Do not use for prose cleanup or generic code review.

## Hard Rules

- Measure the delta: run every case with the Skill loaded and without it. A case that passes in both arms measures nothing.
- Grade with binary, atomic criteria. Never use holistic 1–10 scores.
- Run each case at least 3 times per arm; one run is not signal.
- Invariant criteria (scope, safety, preserved meaning) must not regress and block a keep verdict whatever the objective gain. Optimize objective criteria only.
- Keep 2–3 holdout cases unseen while editing. Accept a change only if the holdout does not regress.
- Prefer code graders. An LLM judge needs a per-criterion checklist and calibration against human verdicts.
- Use the repository runner (`npm run eval -- <skill>`) for validation, code grading, and the verdict; never grade from memory.
- A criterion no check can grade stays judge or human and is reported ungraded; it is never counted as passed.
- Stop on plateau or budget, never because every score is perfect.

## Decision Gates

| Question | Rule |
| --- | --- |
| What is measured? | Behavior output → output cases; activation → should-trigger and should-not-trigger cases. |
| Which grader? | Deterministic check → code; open-ended quality → judge checklist; taste → human spot check. |
| Keep or revert? | Invariant regression → revert; objective gain that holds on holdout → keep; otherwise revise. |
| Which cases? | Typical, edge, ambiguity, and negative-activation cases. |
| No runner or check for a criterion | Add a code check with a test when the question is mechanically decidable; otherwise mark it judge or human and keep it ungraded in the verdict. |

## Execution Steps

1. Read the target `SKILL.md`; turn its Hard Rules and Output Contract into candidate criteria.
2. Build 5–15 cases with input, expected behavior, and per-criterion checks; reserve 2–3 as holdout. Validate them with `npm run eval -- <skill>`.
3. Implement graders: code first (add a check type with a test), judge rubric second, human calibration last.
4. Record both arms at least 3 times, either under `evals/<skill>/runs/<case-id>/<with|without>/run-<n>.md` or through `--runner`; record pass rate per criterion, not a single case score.
5. Run `npm run eval -- <skill>` and report the delta, listing invariant regressions before objective gains.
6. Propose the smallest Skill edit that targets failing criteria; re-run failing cases plus the full regression set.
7. Accept a baseline update only from a keep verdict (`--update-baseline`); repeat until plateau or budget, then deliver a keep/revise/revert verdict with evidence.

## Output Contract

Return: target Skill; case and holdout counts; criteria table with pass rate per arm; invariant regressions; ungraded criteria; proposed edits; stop reason; verdict.

## References

- `references/eval-method.md` — case schema, grader rules, runner commands, noise handling, and stopping guidance.
- `assets/cases.template.yaml` — case file template.
- `../../scripts/eval-skill.mjs` — validates cases, records optional runs, grades code checks, and computes the verdict.
- `../../scripts/lib/eval-cases.mjs` — shared parser, validator, and code checks used by the runner and Skill lint.
- `../../evals/unslop/cases.yaml` — the repository's working eval file.
