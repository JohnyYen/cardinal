# Skill Eval Method

Working detail for `skill-eval`. `SKILL.md` is the contract; this file is the method.

## What a Skill Eval Measures

A Skill is an instruction contract, so its eval measures the behavior delta it produces: the same cases run with the Skill loaded (arm A) and without it (arm B). Absolute quality is secondary. A case that passes in both arms is a ceiling case: it only guards regressions.

## Case Schema

Each case defines:

- `id` — stable name, e.g. `U-01-broad-cleanup`.
- `kind` — `output` (grade a produced artifact) or `activation` (grade whether the Skill loaded or stayed out).
- `request` — the user prompt given to the runner.
- `input` / `source` — the material the runner works on.
- `criteria` — binary checks, each tagged `invariant` or `objective`.
- `graders` — one or more of `code`, `judge`, `human`.
- `holdout` and `runs` — see below.

Take cases from real requests or real failures. 5–15 cases is enough to start; more cases buy less than better criteria.

## Criteria Rules

- One criterion = one observable yes/no question.
- Invariants protect meaning, scope, safety, voice, and preserved uncertainty. They must never regress.
- Objectives measure the improvement the Skill promises (filler removal, format compliance, correctness).
- A vague criterion ("is it better?") is not a criterion.

## Graders

1. Code, in this order: schema or format validity, forbidden and required phrases, diff scope (untouched parts identical), preserved tokens (numbers, hedges, identifiers), length or structure ratios.
2. LLM judge, only for open-ended criteria. Give it the source, the output, and a per-criterion checklist. It returns one binary verdict per criterion, never a global score. Blind it to the arm when possible and calibrate it against roughly ten human-labeled examples. Watch position, verbosity, and self-preference bias.
3. Human, for calibration and for final acceptance of the Skill diff, not for every run.

## Ratio Grader Calibration

- Measure ratios on the revised artifact only. Strip Output Contract annotations, notes, or preambles before counting; they are not part of the edit.
- Calibrate the threshold per case from the source's filler density. A filler-dense paragraph can target 0.6; an already-tight one needs 0.8 or the criterion punishes legitimate edits. Record the threshold next to the case.

## Runs and Noise

- At least 3 runs per case per arm, each in a fresh context.
- Same model, settings, and case text across arms; only the Skill presence changes.
- Report pass rate per criterion. Treat small deltas as noise: a criterion that flips between runs is unstable and needs more runs or a better grader.
- Do not average invariants with objectives. Invariant failures block; objective pass rates inform.

## Holdout and Overfitting

Reserve 2–3 cases and do not look at them while editing the Skill. Check them after each accepted edit. A rising train pass rate with a falling holdout pass rate is overfitting: revert and simplify the edit.

## Stopping

Stop when either:

- two consecutive iterations show no improvement beyond observed variance, or
- the run budget is spent.

Never stop because every score is perfect. Report the stop reason and the unresolved failures.

## Report Template

```
Skill: <id>          Cases: <n> (holdout <h>)          Runs/arm: <N>

Criterion            Arm B (no skill)   Arm A (skill)   Delta   Kind
<name>               <pass rate>        <pass rate>     <±>     invariant|objective

Invariant regressions: <none | list>
Proposed edits: <smallest edit per failing criterion>
Stop reason: <plateau | budget>
Verdict: keep | revise | revert
Unresolved: <known failures and why>
```
