---
name: feature-map
description: "Trigger: feature map, product functionality, where is this implemented, functional index. Maintain a compact map of features to their technical references."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Feature Map

## Activation Contract

Use when the user asks what functionality a product offers, where a feature is implemented, or when a functional behavior change requires updating the project-root `feature-map.yaml`.

## Hard Rules

- Keep exactly one `feature-map.yaml` at the project root; never use `.engineering/`.
- Describe product functionalities and their relationships, not the internal file tree.
- Reference components, entrypoints, rules, flows, and verifications without duplicating source documentation.
- Label each feature `confirmed`, `inferred`, or `pending`; never present an inference as confirmed.
- Load and update selectively; do not inject the entire map into context.
- When no feature-map tool is registered, edit `feature-map.yaml` directly under `references/schema.md` and validate it with the project's parser or test; never pretend a `create`, `query`, `update`, or `validate` operation ran.
- CodeGraph is optional and complementary: the map explains function, CodeGraph explains code structure.

## Decision Gates

| Need | Operation |
| --- | --- |
| No map exists | `create` |
| Locate or inspect functionality | `query` |
| Functional behavior or references changed | `update` |
| Check consistency before relying on the map | `validate` |

## Execution Steps

1. Classify the request as `create`, `query`, `update`, or `validate`.
2. For queries, filter by text or certainty and return only matching features.
3. For updates, change only the affected feature; preserve unrelated references.
4. Run validation after every write and report pending, inferred, or inconsistent data explicitly.
5. When CodeGraph is unavailable, continue with native project tools and state the limitation only if it matters.

## Output Contract

Return the operation, matching or changed features, the `feature-map.yaml` path, and the validation result. Distinguish confirmed facts from inferred or pending entries.

## References

- `references/schema.md` — supported YAML fields and invariants.
- `../../CARDINAL-PRD-v1.1.md` — Feature Map requirements in §10 and testing expectations in §19.4.
