---
name: show-me-your-work
description: "Trigger: evidence, traceability, explain what changed, verification report. Show concise observable work and decisions."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Show Me Your Work

## Activation Contract

Use when the user asks for evidence, traceability, or a clear account of how an outcome was verified.

## Hard Rules

- Report observable files, commands, results, and decisions; do not invent evidence.
- Distinguish completed, failed, skipped, and unverified checks.
- Never report a check as passed when it was skipped, not run, or inferred from code inspection.
- Provide concise rationale and evidence summaries, not private hidden reasoning.

## Decision Gates

| Request | Evidence |
| --- | --- |
| Change summary | Files, behavior, and relevant commit boundary. |
| Verification report | Exact commands, counts, failures, and limitations. |
| Contested claim | Smallest reproduction command and its raw result. |

## Execution Steps

1. Collect only evidence directly related to the requested outcome.
2. Tie each requirement to implementation and observed checks.
3. Identify uncertainty, environmental limitations, and deferred work.
4. Present the smallest trace that lets a reviewer reproduce the conclusion.

## Output Contract

Return a requirement-to-evidence summary with exact commands and honest check status.

## References

None.
