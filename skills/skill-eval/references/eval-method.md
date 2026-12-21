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
- `expect` — for activation cases only: `skill-loaded` or `skill-not-loaded`.
- `criteria` — binary checks, each tagged `invariant` or `objective`.
- `grader` per criterion — one of `code`, `judge`, `human`.
- `check` per code criterion — the machine-readable check the runner executes.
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

## Code Checks

The runner supports these `check` types today. Add a type only with a test in `test/evals/`.

| Type | Fields | Passes when |
| --- | --- | --- |
| `max-word-ratio` | `ratio` | Word count of the output is at most `ratio` times the source. |
| `required-patterns` | `patterns`, optional `ignoreCase` | Every regular expression matches the output. |
| `forbidden-patterns` | `patterns`, optional `ignoreCase` | No regular expression matches the output. |
| `unchanged-sentences` | `sentences` | Each numbered source sentence appears unchanged in the output. |

A criterion with `grader: judge` or `grader: human` needs no `check`; the runner reports it as ungraded.

## Ratio Grader Calibration

- Measure ratios on the revised artifact only. Strip Output Contract annotations, notes, or preambles before counting; they are not part of the edit.
- Calibrate the threshold per case from the source's filler density. A filler-dense paragraph can target 0.6; an already-tight one needs 0.8 or the criterion punishes legitimate edits. Record the threshold next to the case.

## Runs and Noise

- At least 3 runs per case per arm, each in a fresh context.
- Same model, settings, and case text across arms; only the Skill presence changes.
- Report pass rate per criterion. Treat small deltas as noise: a criterion that flips between runs is unstable and needs more runs or a better grader.
- Do not average invariants with objectives. Invariant failures block; objective pass rates inform.

Recorded runs live at `evals/<skill>/runs/<case-id>/<with|without>/run-<n>.md`. A runner can record them instead: `npm run eval -- <skill> --runner "<command>"`. The command receives one JSON payload on stdin (`skill`, `skillPath`, `caseId`, `arm`, `run`, `request`, `source`, `expect`) and writes the artifact to stdout. It is responsible for loading the Skill in the `with` arm and omitting it in the `without` arm.

## Runner and Enforcement

`npm run eval -- <skill>` is the default procedure; `npm run eval:check` validates every eval directory in CI.

Deterministic and cheap, enforced by the runner and by `npm run lint`:

- Case schema: unique IDs, valid kinds and graders, a binary question per criterion, an invariant per case.
- Method rules: `runs >= 3`, 2–3 holdout cases, activation cases declare `expect`.
- Code criteria: every `grader: code` criterion has a supported `check`.
- Grading: code checks run against recorded outputs.
- Regression: an invariant pass rate below `evals/<skill>/baseline.json` blocks with a revert verdict.

Needs a live model or provider:

- Producing the arm outputs. The runner degrades to validation and a blocked verdict when no runs exist.

Needs judgment:

- Case design, ratio calibration, judge rubrics, judge calibration, and final human acceptance of a Skill edit.
- A judge or human criterion stays ungraded in the runner report; it is never counted as passed.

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
Ungraded: <criteria waiting on a judge or human>
Proposed edits: <smallest edit per failing criterion>
Stop reason: <plateau | budget>
Verdict: keep | revise | revert
Unresolved: <known failures and why>
```
