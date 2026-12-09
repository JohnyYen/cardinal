---
name: teach
description: "Trigger: explain a concept, teach me, help me understand. Teach an engineering concept using the user's current context."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Teach

## Activation Contract

Use when the user asks to understand a software-engineering concept, design choice, or tool behavior.

## Hard Rules

- Start from the user's actual question and known experience; do not deliver an unrelated tutorial.
- Distinguish general principles from facts specific to this repository or runtime.
- Prefer a concrete example that clarifies the concept without adding implementation scope.

## Decision Gates

| Question | Teaching approach |
| --- | --- |
| User asks “what” or “how” | Explain the mechanism and one relevant example. |
| User asks “why” or compares options | Explain the tradeoff and the condition where each option fits. |

## Execution Steps

1. Name the concept in plain language.
2. Explain the problem it addresses and the mechanism involved.
3. Connect it to the user's code or request only when evidence supports the connection.
4. Close with one practical takeaway or a concise example.

## Output Contract

Return the concept, why it matters, a contextual example, and a short takeaway.

## References

None.
