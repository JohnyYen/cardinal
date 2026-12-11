# Feature Map Schema

The project-root `feature-map.yaml` is a compact functional index. The supported YAML subset uses plain mappings and JSON flow values for strings and lists.

```yaml
version: 1
project: "cardinal"
features:
  - id: "plugin-foundation"
    name: "OpenCode plugin foundation"
    summary: "Registers the CARDINAL agent, commands, and bundled Skills."
    certainty: "confirmed"
    entrypoints: ["index.ts", "src/index.ts"]
    components: ["OpenCodeConfigAdapter"]
    rules: ["Does not change default_agent."]
    flows: ["A user selects the cardinal agent."]
    verifications: ["test/plugin/plugin-entrypoint.test.mjs"]
```

## Fields

| Field | Required | Shape |
| --- | --- | --- |
| `version` | Yes | Exactly `1`. |
| `project` | Yes | Non-empty project name. |
| `features` | Yes | List of feature mappings. |
| `id` | Yes | Unique lowercase kebab-case identifier, at most 64 characters. |
| `name` | Yes | Non-empty display name. |
| `summary` | Yes | Short functional summary. |
| `certainty` | Yes | `confirmed`, `inferred`, or `pending`. |
| `entrypoints` | No | List of code entry paths or symbols. |
| `components` | No | List of architecture components. |
| `rules` | No | List of behavioral rules or constraints. |
| `flows` | No | List of user or system flows. |
| `verifications` | No | List of tests or verification references. |

## Invariants

- Store only one map at the project root; never use `.engineering/`.
- Feature IDs are unique.
- A repeated reference inside one feature field is invalid.
- A `confirmed` feature needs at least one entrypoint or component.
- Keep `inferred` and `pending` entries visibly marked rather than presenting them as confirmed.
- Do not duplicate source documentation; reference the owning paths and symbols.
