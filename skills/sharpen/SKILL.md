---
name: sharpen
description: "Trigger: vague goal, requirements, acceptance criteria, scope boundaries. Refine an engineering request into verifiable outcomes."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Sharpen

## Activation Contract

Use when an engineering goal is known but its observable success conditions, constraints, or first-slice boundary are unclear.

## Hard Rules

- Do not invent business rules, acceptance criteria, or non-goals.
- Distinguish user statements, repository evidence, and assumptions.
- Ask only about a consequential gap; otherwise state a bounded assumption.

## Decision Gates

| Gap | Response |
| --- | --- |
| Observable behavior is unclear | Propose a measurable acceptance statement grounded in the request. |
| Scope can be split safely | Identify the smallest coherent first slice. |
| Product choice changes outcomes | Delegate the single deciding question to `interrogate`. |

## Execution Steps

1. Restate the desired outcome and current-state gap.
2. Identify constraints, edge cases, and evidence needed to prove completion.
3. Separate required behavior from optional improvements.
4. Return the refined scope for confirmation when a decision remains open.

## Output Contract

Return the goal, acceptance criteria, constraints, non-goals, assumptions, and unresolved decision only when relevant.

## References

- `../interrogate/SKILL.md` - the single question that changes the design.
