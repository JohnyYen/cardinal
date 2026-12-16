---
name: statechart
description: "Trigger: statechart, state machine, visualize states, model-checking diagram. Draw a checked state machine from a TLA+ model or Lean proof, marking broken states and shortest paths."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Statechart

## Activation Contract

Use when a state machine must be made legible for review: a flow has states and transitions, a formal model or proof exists, or a reviewer needs to see which states break a rule and how to reach them. The chart is a projection of a checked model, never a substitute for the check.

## Hard Rules

- Generate the chart from the model or proof, not from memory or the code's naming. The picture and the checked model must not drift apart.
- Label the checked status honestly: checked within bounds, unchecked, or proved. Never present a diagram as proof.
- Mark every state that breaks an invariant, and give the shortest path to each in the reader's words (user-visible states and events).
- Before reporting a bug path, reproduce it in the real code. A modeling error must never reach the reader as a bug.
- Escalate a reproduced bug path to a constraint: a regression test, lint rule, or type constraint in the project suite, with the checked model kept as the proof. A chart alone does not prevent recurrence.
- Draw Lean proofs as a lemma dependency flowchart with a proof tree, flagging unproven gaps, failing steps, native code, and custom axioms.
- Keep the model small: abstract away detail that cannot affect the property being reviewed.
- If the checker or prover is unavailable, still draw the model but label it unchecked and say what was not run.

## Decision Gates

| Input | Action |
| --- | --- |
| TLA+ model | Run TLC when available; draw Mermaid; mark invariant violations. |
| Lean 4 proof | Draw the lemma dependency graph and proof tree; flag gaps and axioms. |
| Counterexample found | Give the shortest path in user terms, then reproduce it in code before reporting. |
| Checker unavailable | Draw an unchecked chart and state the limitation. |
| Model and code disagree | Report the drift; do not hide it in the diagram. |
| Model too large to read | Collapse internal states that do not change the property; say what was collapsed. |

## Execution Steps

1. Take the model or proof as input and identify the property or invariants the reader cares about.
2. Run the available checker or prover; record tool, version, bounds, and result.
3. Render a Mermaid statechart with stable state ordering.
4. Mark each violated state and compute the shortest path to it.
5. Translate each path into the reader's terms: what the user sees and does.
6. Reproduce each reported bug path in the real code; reclassify model-only findings as modeling errors.
7. Hand off the chart, the paths, the checked status, and the coverage limits.

## Output Contract

Return the Mermaid chart, checked status (unchecked / checked within bounds / proved), the invariants, tool and bounds, every violated state with its shortest path, the code reproduction result for each, and what the model does not cover.

## References

- `../create-formal-verification-skill/SKILL.md` - when the model does not exist yet.
- `../show-me-your-work/SKILL.md` - evidence and honest check status.
- `../../CARDINAL-PRD-v1.1.md` - CARDINAL product requirements and Engineering Profile scope.
