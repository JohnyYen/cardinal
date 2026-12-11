---
name: code-intelligence
description: "Trigger: codegraph, code intelligence, index project, call graph, blast radius. Query code structure with CodeGraph or native fallback."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Code Intelligence

## Activation Contract

Use when a software-engineering task needs structural code understanding, symbol relationships, call paths, impact analysis, or project indexing, and when CodeGraph may be available.

## Hard Rules

- CodeGraph is optional: detect it and check project initialization before querying.
- Never initialize or reindex a project without an explicit user request; CARDINAL initialization and CodeGraph initialization are separate operations.
- Delegate indexing to CodeGraph; do not build a second indexer.
- When CodeGraph is unavailable, use native project tools and continue the task.
- Resolve the executable from PATH or explicit configuration; do not hardcode machine paths or start MCP servers during plugin load.

## Decision Gates

| Situation | Action |
| --- | --- |
| CodeGraph unavailable | Use native file/symbol search; report the fallback. |
| Available but project not indexed | Offer the explicit `codegraph init` operation; do not run it implicitly. |
| Indexed and query is structural | Use `codegraph explore`, `query`, `callers`, `callees`, or `impact`. |
| Query fails or returns nothing | Fall back to native tools; report the failure. |

## Execution Steps

1. Detect the CodeGraph CLI and read project status, including whether the index exists.
2. For an uninitialized project, ask before running the explicit initialization/index operation.
3. Query only the narrow symbol, flow, or impact needed; keep results bounded.
4. Normalize paths and symbols, and distinguish CodeGraph evidence from native fallback evidence.
5. After a change, run `codegraph sync` only when the user requests refreshing the index.

## Output Contract

Return the query, source (`codegraph` or native fallback), normalized findings with paths, any index/initialization status, and limitations. Never claim CodeGraph was used when it was unavailable.

## References

- `../../CARDINAL-PRD-v1.1.md` — Code Intelligence requirements in §12 and evaluation criteria in §19.6.
