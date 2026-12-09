---
name: arena
description: "Trigger: compare designs, alternatives, tradeoffs, competing approaches. Evaluate distinct options against the same criteria."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Arena

## Activation Contract

Use when a meaningful engineering decision has at least two viable approaches with different consequences.

## Hard Rules

- Compare genuinely distinct options, not cosmetic variations.
- Use the same requirements and evaluation criteria for every option.
- Keep user preferences and unverified assumptions visible; do not manufacture consensus.

## Decision Gates

| Options | Action |
| --- | --- |
| One viable approach | Explain why it fits; do not stage a fake competition. |
| Multiple viable approaches | Compare tradeoffs and identify the condition that favors each. |

## Execution Steps

1. State the decision and constraints.
2. Name the smallest set of viable alternatives.
3. Compare correctness, complexity, portability, reversibility, and verification cost when relevant.
4. Recommend an option with evidence and explain when the recommendation would change.

## Output Contract

Return the decision, options, tradeoffs, recommendation, assumptions, and unresolved user choice if one remains.

## References

None.
