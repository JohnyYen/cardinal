---
name: how
description: "Trigger: how does this work, call flow, code path, behavior trace. Explain implementation from repository evidence."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# How

## Activation Contract

Use when the user asks how a feature, command, module, or data flow currently works.

## Hard Rules

- Trace the public entry point through relevant calls and state changes.
- Cite concrete file paths and symbols; separate confirmed behavior from inference.
- Use CodeGraph only when available; fall back to native repository tools without blocking.

## Decision Gates

| Evidence | Action |
| --- | --- |
| One focused flow | Trace it directly and keep the explanation narrow. |
| Broad impact or many modules | Map the relevant boundaries before summarizing. |

## Execution Steps

1. Identify the entry point, inputs, and observable result.
2. Follow the call path through validation, domain logic, persistence, and output where present.
3. Note error paths and optional integrations that alter the flow.
4. Verify each claim against source or a runnable observation.

## Output Contract

Return a short flow summary, key symbols and files, evidence, and any uncertainty or fallback used.

## References

None.
