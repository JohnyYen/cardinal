---
name: no-comments
description: "Trigger: code comments, comment cleanup, inline explanations. Keep comments only for non-obvious constraints and external context."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# No Comments

## Activation Contract

Use when adding, reviewing, or removing comments in source code.

## Hard Rules

- Do not add a comment that restates the next line or explains syntax.
- Keep comments for external constraints, non-obvious decisions, or context the code cannot express.
- Never remove a comment that preserves a real invariant without first encoding or relocating that knowledge.

## Decision Gates

| Comment purpose | Action |
| --- | --- |
| Repeats behavior visible in names or code | Remove it or improve the code. |
| Records a necessary non-obvious constraint | Keep it concise and specific. |

## Execution Steps

1. Identify what information the comment adds beyond the code.
2. Check whether names, structure, or types can express it better.
3. Preserve external rationale that future maintainers cannot infer locally.
4. Re-read the surrounding code to confirm meaning remains clear.

## Output Contract

Report only substantive comment changes and why retained context cannot be expressed in code.

## References

None.
