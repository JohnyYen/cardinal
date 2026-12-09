---
name: recall
description: "Trigger: remember prior work, previous decision, how we solved this, project memory. Retrieve only relevant scoped context."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Recall

## Activation Contract

Use when the user asks to remember prior work or a current task materially depends on earlier project decisions.

## Hard Rules

- Search only the active project and current change scope unless the user asks for broader recall.
- Treat stale or unverified memory as a lead, not current fact.
- Do not claim memory was saved or retrieved when the integration is unavailable.

## Decision Gates

| Memory availability | Action |
| --- | --- |
| Engram is configured and reachable | Search the narrow project/spec scope and verify relevant evidence. |
| Engram is absent or unavailable | Use repository history and local docs; state the limitation. |

## Execution Steps

1. Identify the specific decision, fix, or time range to recall.
2. Retrieve the narrowest matching record and verify it against current files when applicable.
3. Separate remembered conclusions from current observations.
4. Return only details relevant to the user's question.

## Output Contract

Return the recalled fact, its source or verification status, and any stale or missing context.

## References

None.
