---
name: technical-writing
description: "Trigger: technical documentation, README, API guide, architecture note. Write accurate, scannable docs grounded in implemented behavior."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Technical Writing

## Activation Contract

Use when creating or revising technical documentation, API descriptions, onboarding guidance, or architecture notes. It owns structure, accuracy, and completeness; prose-only tightening hands off to `unslop`.

## Hard Rules

- Document behavior that exists or label planned behavior explicitly.
- Lead with the reader's task, then reveal details progressively.
- Prefer concise examples and exact commands; never claim an unrun command works.
- Keep generated technical documentation in English unless the user or project explicitly requires another language.

## Decision Gates

| Reader need | Structure |
| --- | --- |
| Perform a task | Quick path, command, expected result, troubleshooting. |
| Understand a system | Purpose, boundaries, data flow, decisions, limitations. |

## Execution Steps

1. Identify the reader, goal, prerequisites, and authoritative source.
2. Organize around the reader's questions rather than internal file order.
3. Verify commands, paths, and claims against the implementation.
4. Remove redundant explanation and preserve important caveats.

## Output Contract

Return the document or targeted edits, plus the evidence used to verify technical claims.

## References

- `../unslop/SKILL.md` - prose-only tightening when structure and accuracy are already right.
