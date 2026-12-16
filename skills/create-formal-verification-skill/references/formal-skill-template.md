# Generated Formal Verification Skill Template

Write the generated Skill to the project's agent Skill directory as `formal-<property>/SKILL.md`. It must let a new agent recheck the property with one command and know exactly what the check covers.

```markdown
---
name: formal-<property>
description: "Trigger: check <property>, verify <area>. Recheck <property> with <tool>."
---

# Formal <Property>

## Property

- Statement: `<invariant, temporal property, or theorem, in code terms>`
- Why it matters: `<what breaks for the user if it fails>`
- Why tests miss it: `<race, retry, ordering, every-input, every-size>`

## Tool

- Tool and version: `<TLA+ / TLC, Lean 4, CBMC, Kani, property-based runner>`
- Bounds: `<what the bound covers, or "unbounded proof">`
- Why this tool: `<the question it answers>`

## Run

```sh
<one exact command>
```

| Result | Expected output |
| --- | --- |
| pass | `<marker>` |
| fail | `<counterexample marker>` |
| inconclusive | `<marker>` |

## Coverage

- Code covered: `<paths, symbols, functions>`
- Last matching commit: `<sha>`
- Mapping risk: `<where the model and the real code can drift>`
- Empirical reproduction: `<command or steps that reproduce a counterexample in the real code>`

## Broken Variant

- `<the deliberately broken variant or mutation that must fail>`
- Command: `<how to run it>`
- Expected: `<failure>`

Never trust this check until the broken variant fails.

## Evidence

- `<where results are stored>`
- Invalidated by: `<code change, tool upgrade, bound change>`

## Limits

- `<what the check does not cover: unmodeled behavior, bounds, spec assumptions>`
- A pass covers the model or the bound, not the whole system.
```

## Rules for the Generator

- One property per Skill; a second property gets its own Skill.
- The property is written before the tool is chosen.
- The broken variant is part of the deliverable, not an optional demo.
- Every counterexample is reproduced in the real code before it is reported as a product bug: the model or proof establishes the bound, the reproduction establishes the bug.
- Record the commit; a check without a commit is stale by default.
- If the tool cannot run in this environment, write the Skill but mark it `blocked`, never `verified`.
