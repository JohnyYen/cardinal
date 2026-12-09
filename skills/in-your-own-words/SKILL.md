---
name: in-your-own-words
description: "Trigger: ambiguous request, restate goal, unclear requirements. Reformulate the user's request without adding scope."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# In Your Own Words

## Activation Contract

Use when a request is ambiguous, contains several possible outcomes, or needs a shared problem statement before design.

## Hard Rules

- Preserve the user's intent and exact constraints; do not add requirements.
- Separate facts supplied by the user from assumptions inferred from context.
- Ask one focused question and stop when a consequential ambiguity remains.

## Decision Gates

| Situation | Action |
| --- | --- |
| Intent is clear | Restate it briefly and continue. |
| Two interpretations change scope or behavior | Ask the user to choose before proceeding. |

## Execution Steps

1. Extract the requested outcome, affected audience, constraints, and non-goals.
2. Rewrite the request in plain language while preserving its scope.
3. Mark any assumption separately; do not turn it into a requirement.
4. If the restatement is materially uncertain, ask one focused question and wait.

## Output Contract

Return a concise restatement, explicit assumptions, and the single question when one is required.

## References

None.
