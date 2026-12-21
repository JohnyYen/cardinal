# CARDINAL for OpenCode

CARDINAL is an Engineering Profile plugin for OpenCode. Its portable core is separate from the OpenCode configuration adapter. Source: [JohnyYen/cardinal](https://github.com/JohnyYen/cardinal).

## Local development

Run the dependency-free test suite with:

```sh
npm test
```

For isolated local tests on OpenCode 1.19.5, register the package entrypoint as a direct plugin file in an isolated config:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": ["/absolute/path/to/cardinal/index.ts"]
}
```

The package-directory discovery probe did not expose the agent in this OpenCode version, so do not use that path as the local verification procedure. The direct entrypoint test registers `cardinal`, its commands, and the bundled Skills without changing `default_agent` or copying Skills into project directories.

## Global installation

OpenCode 1.19.5 can install the npm package globally with:

```sh
opencode plugin opencode-cardinal -g
```

The npm package name is registered. If the registry still serves only a staging placeholder, use the direct local entrypoint above until the CARDINAL release is published. Restart OpenCode after installing or changing configuration-time plugin files.

After installation, select `cardinal` from the agent picker or use `@cardinal`. CARDINAL does not change OpenCode's `default_agent`.

## Engineering Skills

The package bundles the Engineering Profile's workflow, discovery, research, design, testing, planning, correction, and code-quality Skills. OpenCode discovers the package directory globally; each Skill's description controls when it is offered, so the full catalog is not loaded into every request. The Core SkillRegistry provides deterministic intent-tag and dependency resolution for orchestration consumers. The principle registry is loaded only when a specific decision needs it. Verification is layered: deterministic checks and tests first, runtime verification second, and formal verification for the parts that need it; feedback Skills route a durable correction to the hardest enforceable guard, whether CI, lint, AGENTS.md, or memory.

## Skill evals

Eval cases live in `evals/<skill>/cases.yaml` and follow the `skill-eval` method: binary criteria, with/without arms, at least 3 runs per arm, and 2–3 holdout cases. Code-graded criteria carry a machine-readable `check`.

```sh
npm run eval -- unslop          # validate, grade recorded runs, report a verdict
npm run eval:check              # validate every eval directory (CI)
```

Recorded outputs go under `evals/<skill>/runs/<case-id>/{with,without}/run-<n>.md`, or an external command can record them with `--runner`. Without recorded runs the runner validates the cases, reports `blocked`, and prints no pass rate. A baseline at `evals/<skill>/baseline.json` turns a later invariant drop into a failing revert verdict. Judge and human criteria stay ungraded in the report. Skill lint also validates eval case files, so `npm run lint` catches a malformed case before CI.

## Feature Map

The project-root `feature-map.yaml` is a compact functional index: each feature lists its certainty plus references to entrypoints, components, rules, flows, and verifications. The `feature-map` Skill supports `create`, `query`, `update`, and `validate`. It complements CodeGraph rather than replacing it; neither is mandatory for the other.

## Project initialization

Project initialization is separate from plugin installation. `/cardinal-init` prepares the current project root by creating the Spec Manager lifecycle layout (`specs/01-new`, `specs/02-specifying`, `specs/03-in-progress`, `specs/04-integrated`) and a minimal valid `feature-map.yaml` when it is missing. It is idempotent: existing files and directories are never overwritten, and a re-run reports what already existed. It writes only inside the project root and does not change global configuration, Engram, CodeGraph, or another project. CodeGraph initialization stays a separate explicit step.

The same operation is available to embedders as `initializeProject(projectRoot, { projectName })` in `src/adapters/fs/project-initializer.ts`.

## CodeGraph

CodeGraph is an optional structural code-intelligence integration. CARDINAL detects the `codegraph` CLI or MCP tool, checks whether the project index exists, queries it when available, and otherwise falls back to native file search. It never builds a second indexer and never initializes a project implicitly. On OpenCode 1.19.5 the tested CLI is CodeGraph 1.6.2; this repository has no `.codegraph/` index yet. To index it explicitly, run `codegraph init -y /path/to/project` (or the equivalent MCP operation) when you want that project-local state.

## Application Control

Application Control observes and verifies real application behavior through adapters. The CLI/TUI adapter manages bounded local process sessions with observation, interaction, evidence, timeout, and cleanup. The UI/Browser adapter requires an injected browser driver; without one it reports `DRIVER_UNAVAILABLE` instead of pretending to drive a browser. `PlaywrightBrowserDriver` implements that port over an injected Playwright module, and `createPlaywrightBrowserDriver()` loads `playwright` when it is installed. Playwright is an optional peer dependency: run `npm install playwright` and `npx playwright install chromium` to enable real browser sessions. When `@opencode-ai/plugin` is available, the plugin registers an `application_control` tool so the agent can discover, launch, observe, navigate, interact, verify, capture evidence, and clean up sessions. Desktop and Mobile adapters are reserved for later. Feature Map identifies functionality; Application Control executes and verifies it.

## Memory

Memory is scoped as `global`, `project`, or `spec`; spec operations may read global and same-project memories but never another spec's memories. Engram is an optional durable provider: when it is unavailable, recall returns no memories and unrelated work continues. Promotions advance one scope at a time (`spec → project → global`) and a global change requires approval rather than an automatic write. Memory is separate from Execution State, spec documents, and the Spec Manager event log.

## Optional MCP configuration

Existing Engram and CodeGraph entries are preserved. A server may be supplied through the plugin options when the package is configured in `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": [
    [
      "opencode-cardinal",
      {
        "mcp": {
          "engram": { "type": "local", "command": ["engram", "mcp"] },
          "codegraph": { "type": "local", "command": ["codegraph", "serve", "--mcp"] }
        }
      }
    ]
  ]
}
```

MCP entries are optional; CARDINAL does not launch or probe servers during plugin configuration. CodeGraph remains optional and project initialization remains separate from plugin installation.

## Model configuration

Models can be declared per task need and are resolved through the core Model Registry (`src/core/model/registry.ts` and `src/core/model/selection.ts`). Interpretation and execution are configured independently (PRD §4.6, FR-023). OpenCode runs one model per agent run, so the two needs map to CARDINAL's two runtime surfaces: `interpretation` sets the model for the `/cardinal` command and `execution` sets the model for the `cardinal` agent.

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": [
    [
      "opencode-cardinal",
      {
        "models": {
          "interpretation": { "id": "claude-haiku-4-5", "providerId": "anthropic" },
          "execution": {
            "id": "claude-sonnet-4-5",
            "providerId": "anthropic",
            "capabilities": ["code-generation"]
          }
        }
      }
    ]
  ]
}
```

`id` and `providerId` are required; `capabilities` is optional metadata used by registry resolution. A resolved model is formatted as OpenCode's `providerId/id` reference. Model configuration is optional: without it, CARDINAL leaves OpenCode's existing model selection untouched. An entry that is invalid, ambiguous, or declares the same model ID with different providers is reported as unresolved by `/cardinal-status` and is not applied. Explicit `model` values already present in `opencode.json` are preserved.

## Publishing

Publishing is automated by [`.github/workflows/publish.yml`](./.github/workflows/publish.yml). A GitHub Release publication, or a manual `workflow_dispatch` with dry-run disabled, runs the full lint and test suite, checks the package contents and release assumptions, then publishes with npm provenance.

One-time setup by the package owner:

1. On npmjs.com, open the `opencode-cardinal` package settings and add a GitHub Actions Trusted Publisher with owner `JohnyYen`, repository `cardinal`, workflow filename `publish.yml`, and environment `npm`. Allow its `npm publish` action: staged publishing is always allowed, but this workflow publishes directly.
2. Optionally add required reviewers to the `npm` environment in GitHub so every publish waits for approval.
3. If Trusted Publishing cannot be used, add an `NPM_TOKEN` secret and wire it into the publish step (`env: NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}`). The checked-in workflow authenticates with OIDC only, so adding the secret alone changes nothing. No npm token is stored in the repository.

Release checklist:

1. From a clean tree, confirm `npm test`, `npm run lint`, and `npm run release:check` pass. `npm run release:check -- v<version>` additionally verifies the intended tag. `npm run pack:dry-run` shows the files that will ship.
2. Bump the version with `npm version patch|minor|major`. It writes `package.json`, commits, and creates the `v<version>` tag; push the commit and tag (for example `git push && git push origin v<version>`).
3. Create a GitHub Release for that exact `v<version>` tag. The tag push alone does not publish; the Release event does.
4. Approve the `npm` environment deployment if reviewers are configured.
5. Verify the result after the workflow finishes:

   ```sh
   npm view "opencode-cardinal@<version>" version dist.tarball
   npm view opencode-cardinal dist-tags
   npm audit signatures   # in a project that installed the package
   ```

Stable versions publish under `latest`; prerelease versions publish under `next`, so `npm install opencode-cardinal` is never moved by a prerelease. A manual `workflow_dispatch` run defaults to `dry-run: true` (verify and pack only); set it to false only when you intend to publish. A published npm version cannot be replaced: deprecate a bad release and publish a patch. Do not run `npm publish` from a workstation.

The workflow uses Node 24. Trusted Publishing needs Node 22.14 or newer and npm CLI 11.5.1 or newer.

## License

Apache-2.0. See [LICENSE](./LICENSE).
