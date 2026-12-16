---
name: interrogate
description: "Trigger: consequential product ambiguity, unresolved constraint, missing decision. Find the single question that changes the design."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Interrogate

## Activation Contract

Use when one unresolved user decision materially changes scope, behavior, safety, or acceptance.

## Hard Rules

- Ask one focused question at a time and stop for the answer.
- Do not ask about implementation details the PRD or repository already settles.
- Do not convert a low-risk assumption into a blocking interview.

## Decision Gates

| Unknown | Action |
| --- | --- |
| Consequential and not inferable | Ask the smallest question that distinguishes the outcomes. |
| Reversible and low impact | State the assumption and continue safely. |

## Execution Steps

1. State the candidate interpretations and how they differ observably.
2. Identify which decision changes scope, policy, or product behavior.
3. Ask a single concise question that separates the interpretations, with clear alternatives when useful.
4. Wait; do not continue the dependent work before the user answers.

## Output Contract

Return one blocking question only when the answer is necessary; otherwise record the bounded assumption.

## References

None.
