# Encode Learning Destinations

Working detail for `encode-learning`. `SKILL.md` is the contract; this file is how each destination is implemented and proven.

## The Ladder

Hardest first:

1. Code design or API change.
2. Project-level check: regression test, lint rule, type constraint, or CI check.
3. AGENTS.md rule.
4. Engram memory.

A learning stops at the first destination that can enforce it. If it can only inform a future reader, it goes to memory and points at the rule that enforces it.

## Classify First

| Question | Consequence |
| --- | --- |
| One-off or recurring? | One-off: fix and close. Recurring: encode. |
| Project or global? | Project rules stay in the project; global needs approval. |
| Deterministic or judgment? | Deterministic goes to a check; judgment to prose or memory. |

## 1. Code Design or API Change

Use when the mistake was possible because the API allowed it. Make the invalid state unrepresentable or the wrong call impossible; do not add a runtime warning that relies on the caller reading it.

- Replace a boolean parameter with two named functions or a discriminated union.
- Split raw input from validated input into distinct types.
- Make the constructor require the invariant; remove the setter that can break it.
- Delete the legacy entry point instead of documenting "do not use".

Proof: the old call site no longer compiles or no longer type-checks; run the type checker and the test suite.

## 2. Project-Level Check

Use when the behavior is deterministic and the project has a runner. Kinds:

- Regression test: assert the public behavior that was wrong.
- Lint rule: forbid the pattern, not the person.
- Type constraint: make the wrong value fail to type-check.
- Eval case validator: encode a rule the eval method states in `scripts/lib/eval-cases.mjs` and prove it with a case fixture.
- CI check: run any of the above on every change.

How to add a regression test:

1. Reproduce the bug and keep the reproduction.
2. Name the test after the behavior, not the fix.
3. Assert the observable outcome through the public entry point.
4. Run it against the OLD behavior and keep the failing output (RED).
5. Apply the fix and run the same test (GREEN).
6. Run the full suite.

```
$ git stash push -- <fix>                 # old behavior
$ <test command> -t "invoice due date"    # RED: expected 2026-02-28, got 2026-03-03
$ git stash pop
$ <test command> -t "invoice due date"    # GREEN: 1 passed
$ <full suite command>
```

A test that passes in both states proves nothing. Never weaken the assertion to reach GREEN.

Lint rule: add the narrowest rule with a message that names the replacement. Type constraint: prefer the domain type over a string. CI: one job that runs the exact command a developer runs locally.

Worked example in this repository: `skill-eval` states "run each case at least 3 times per arm" and "keep 2–3 holdout cases unseen" as prose only. Both now have a project check: `scripts/lib/eval-cases.mjs` rejects `runs: 1` and warns on a holdout count outside 2–3, `scripts/lint-skills.mjs` runs that validation, and `test/evals/eval-cases.test.mjs` proves RED on an invalid case and GREEN on `evals/unslop/cases.yaml`. The Skill text keeps only the method guidance the check cannot decide.

## 3. AGENTS.md Rule

Use only for judgment no check can encode: priorities, tone, when to ask a human, data-handling decisions.

- Project AGENTS.md first; global (`~/.config/opencode/AGENTS.md`) only with explicit approval.
- One imperative rule, one clause of reason, the scope, and what to do instead.
- Keep it short. Link the evidence (issue, spec, commit) instead of retelling it.
- Delete the rule when a check starts covering it.

```
## Migrations
- Never run a destructive migration without a named backup and a rollback command. No automated check can judge this; confirm both exist first.
```

## 4. Engram Memory

Use for context that should inform future sessions but cannot be enforced: why a decision was made, where a spec lives, what was tried and rejected.

Search before saving:

- `mem_context` for recent history.
- `mem_search` with the topic's keywords.
- `mem_get_observation` to read the full existing entry.

Then write:

- New topic: `mem_save` with title, type, scope, a stable `topic_key`, and the What/Why/Where/Learned content.
- Same topic: `mem_update` the existing entry by ID; do not create a second one.

Scopes:

- project: repo facts and decisions (default).
- spec: durable knowledge attached to a spec or a topic key shared by spec work.
- global: cross-project preferences, and only after approval when they change behavior.

Never store secrets, customer data, or speculation. Memory may point to a hard rule; it never replaces one. Include the topic key so the next session finds it, for example `architecture/auth-model`.

## Firing Checklist

Prove each destination actually fires before calling the learning encoded:

- [ ] Code design: the old call no longer compiles; the new API has one obvious correct use.
- [ ] Test: RED on the old behavior with the exact command and output; GREEN after the fix.
- [ ] Lint/type/CI: introduce the forbidden pattern in a scratch change and watch the check fail; revert it and watch it pass.
- [ ] AGENTS.md: a fresh session can quote the rule and apply it to a matching case; the rule does not contradict an existing one.
- [ ] Engram: `mem_search` finds the entry by its topic key; the content has no secret and no speculation; a second search returns no duplicate topic.
- [ ] No weaker duplicate remains: the superseded prose is gone or marked superseded.
- [ ] The evidence is recorded next to the destination.
