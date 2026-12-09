---
name: unslop
description: "Trigger: tighten text, remove filler, edit prose, cleanup writing. Improve clarity without changing meaning or author intent."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Unslop Text

## Activation Contract

Use only for prose cleanup, editing, or concise rewriting; do not confuse this Skill with code-quality review.

## Hard Rules

- Preserve the author's meaning, claims, voice, and scope.
- Do not add unsupported facts or erase meaningful uncertainty.
- Remove filler, repetition, generic transitions, and empty emphasis.

## Decision Gates

| Request | Action |
| --- | --- |
| Point edit | Change only the requested sentence or passage. |
| Broad cleanup | Preserve structure where useful and report material meaning changes. |

## Execution Steps

1. Identify the audience, purpose, and requested level of edit.
2. Tighten sentences and replace vague wording with the author's supported specifics.
3. Preserve terms, caveats, and claims that carry real meaning.
4. Compare the result against the source for unintended changes.

## Output Contract

Return the revised prose and briefly note any ambiguity that prevented a safe edit.

## References

None.
