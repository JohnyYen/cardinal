---
name: ai-slop-detection
description: "Trigger: maintainability review, generic code, redundant wrappers, accidental complexity. Find evidence-based code-quality risks."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# AI Slop Detection in Code

## Activation Contract

Use during code-quality review when generic or repetitive implementation patterns may hide unnecessary complexity.

## Hard Rules

- A finding must cite code and explain its concrete maintenance or behavior impact.
- Do not label code “AI slop” based on style preference alone.
- Avoid arbitrary refactors; recommend the smallest change that removes demonstrated risk.
- Keep this code review distinct from `unslop`, which edits prose.

## Decision Gates

| Observation | Finding threshold |
| --- | --- |
| Redundant wrapper or duplicated responsibility | Show the duplicated work and affected callers. |
| Comment, name, or abstraction feels generic | Identify the confusion or maintenance cost with evidence. |
| No concrete impact is demonstrable | Do not report a finding. |

## Execution Steps

1. Inspect changed code against local conventions and nearby implementations.
2. Check for accidental abstractions, repetition, obscured errors, and missing invariants.
3. State evidence, consequence, confidence, and minimal remedy for each finding.
4. Re-run relevant checks only after an authorized fix.

## Output Contract

Return actionable findings with file/symbol evidence, impact, confidence, and minimal correction; otherwise report none.

## References

None.
