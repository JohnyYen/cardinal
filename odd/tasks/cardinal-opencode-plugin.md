# Cardinal OpenCode Plugin
Objective: Build the installable CARDINAL plugin and Engineering Profile for OpenCode.
Branch: `feature/core-foundation` | Delivery: `ask-on-risk` | Chain: `stacked-to-main` | Test runner: `node --test` (Node v26.4; native TS type stripping; no static type checker installed)

## Specs
1. **S1 — Core structure:** Implement the Stage 1 requirement verbatim: “Establecer estructura del Core.” Keep domain modules independent of OpenCode-specific APIs, as required by NFR-001.
2. **S2 — Shared contracts:** Implement the Stage 1 requirement verbatim: “Definir contratos compartidos.” Use explicit success/error results and stable identifiers; do not introduce runtime dependencies.
3. **S3 — Engineering profile:** Implement the Stage 1 requirement verbatim: “Implementar Profile Management para Engineering.” The registry supports registering and resolving the Engineering profile and keeps profile-owned rules/capabilities separate, covering FR-002 through FR-006. Founder Profile remains out of scope.
4. **S4 — Model registry:** Implement the Stage 1 requirement verbatim: “Implementar Model Registry.” Register model metadata, capabilities and task associations, and resolve only from explicit registration data, covering FR-020 through FR-023.
5. **S5 — Execution State preparation:** Implement the Stage 1 requirement verbatim: “Preparar Execution State.” Define execution, work-unit, snapshot and append-only event contracts in line with §14.2–14.4. This stage does not persist data; filesystem persistence and its versioned format remain deferred until a dedicated adapter phase.
6. **S6 — Runtime boundary:** Implement the Stage 1 requirement verbatim: “Definir el contrato de integración con OpenCode.” Keep the Core free of OpenCode imports; describe runtime integration through ports, covering NFR-001 and FR-061–FR-062.
7. **S7 — Policy foundation:** Establish the Stage 1 Core boundary for the §4.2 component “Policy Management | Aplicar permisos, aprobaciones y restricciones” and the hybrid approval policy in §6.1. Define decisions/contracts only; do not invent operation classifications or auto-approval rules.
8. **S8 — Installable runtime adapter:** Preserve the user requirement verbatim: “el plugin debe de seguir los estandares de opencode para poder instalarse y dotar de lo necesario el entorno de desarrollo”. Implement the PRD Stage 2 requirement: “Crear el plugin instalable.” Target the installed OpenCode 1.19.5 V1 plugin-hook contract; keep the Core runtime-independent.
9. **S9 — Globally selectable profile:** Preserve the user requirement verbatim: “una vez que el plugin cardinal este instalado, se podra utilizar en todos los proyectos, siempre que se escoja el profile de cardinal”. Register the CARDINAL primary agent globally when the plugin is installed globally, but do not change `default_agent`; profile selection remains explicit.
10. **S10 — Global bundled Skills:** Preserve the user preference verbatim: “Lo que quiero es que esas skills no se materialice a nivel de proyecto, sino de forma global”. Bundle Skills in the package and register the package Skills directory through `skills.paths`; never copy Skills into project directories or the real global config during this phase.
11. **S11 — Commands:** Implement the PRD Stage 2 requirement verbatim: “Definir y registrar comandos propios.” Add provisional `/cardinal`, `/cardinal-init`, and `/cardinal-status` commands. Until Spec Manager and Feature Map formats are implemented, `/cardinal-init` is a read-only readiness report and must not create those project artifacts.
12. **S12 — Separate installation from project initialization:** Preserve the PRD statement verbatim: “La instalación del plugin y la inicialización de un proyecto son operaciones distintas.” Keep project initialization scoped to the current project and do not materialize global Skills there.
13. **S13 — Optional MCP integration:** Preserve the PRD requirements verbatim: “El plugin deberá incorporar o inicializar las Skills, los MCP de Engram y CodeGraph, el perfil/orquestador principal de CARDINAL y sus comandos propios.” and “CodeGraph seguirá siendo opcional como herramienta externa; su integración no debe convertirse en una dependencia obligatoria para ejecutar CARDINAL.” Preserve existing MCP entries; only register explicitly configured optional servers, without hardcoded machine paths, credentials, process execution, or network calls.
14. **S14 — Runtime verification:** Implement the PRD Stage 2 requirement verbatim: “Verificar instalación y funcionamiento desde OpenCode.” Test the globally discovered plugin from an isolated XDG config and a different working directory; do not run the LLM or the remote npm installation command.

### Acceptance and checks
- Core and plugin modules execute under the available Node runtime without third-party installation.
- Tests pin registry behavior, deterministic resolution, invalid/duplicate registrations, and execution/event contract invariants through the public module APIs.
- The plugin registers the `cardinal` agent, commands, and bundled Skills without changing `default_agent` or writing to project/global user config.
- Existing MCP definitions remain unchanged; optional MCP configuration is added only through explicit plugin options.
- No persisted execution-state format, CodeGraph requirement, or Founder Profile is introduced.
- Test-first applies where a deterministic expected behavior exists: observe RED, implement GREEN, then refactor with tests green. `tsc` is unavailable; runtime tests do not substitute for static type checking.

### Assumptions
- The earlier Etapa 1 proposal is refined to “prepare” execution state with domain contracts; persistent storage is deferred because the PRD leaves event versioning and internal interfaces pending (§14.2, §23).
- Implementation uses dependency-free TypeScript ES modules and Node’s built-in test runner. No network calls, installs, publishing, or remote operations are authorized by this phase.
- A plugin’s global installation makes its agent and bundled Skills available across projects; project initialization itself remains separate.
- On OpenCode 1.19.5, direct `plugin` config entry for the package `index.ts` is verified; package-directory auto-discovery did not expose the agent, and the npm registry install command remains unverified until publishing/remote authorization.
- Forecast: Stage 1 has 554 authored additions; Stage 2 is expected to exceed 400 lines. T1/T2 and later plugin units are future stacked-to-main PR slices; only local work-unit commits are authorized, with no PR, push, or remote delivery.

## Tasks
- T1 — Shared result/ID contracts, Engineering Profile registry, and Model Registry; S1–S4; inline; implementation and checks complete; commit: `0364f75`; Risk: none.
- T2 — Execution State domain/event/port contracts and policy/runtime boundaries; S5–S7; inline; implementation and checks complete; commit: `e0e2970`; Risk: none (no persisted format or external effects).
- T3 — Public-API behavior tests and full local verification; S1–S7; inline; complete; closeout commit: `2d01689`; RED: initial `node --test` failed on missing Core modules; GREEN: `npm test` passed 13/13; static typecheck unavailable (`tsc` not installed); Risk: none.
- T4 — V1 plugin entrypoint, config adapter, and globally selectable `cardinal` agent; S8–S9; inline; implementation and unit tests complete in worktree; commit: pending; Risk: item 5 (plugin loading/installation contract).
- T5 — Register package-bundled Skills globally and add provisional commands; S10–S12; inline; implementation and unit tests complete in worktree; commit: pending; Risk: item 5 (global plugin configuration behavior).
- T6 — Preserve existing MCP settings and support explicitly configured optional servers; S13; inline; implementation and unit tests complete in worktree; commit: pending; Risk: none (no MCP process starts during plugin load).
- T7 — Isolated global registration and independent read-only verification; S14; inline; direct entrypoint, bundled Skill, and package contents verified; 23/23 tests passed; npm registry installation deferred by user until publication; commit: pending; Risk: item 5.

## Log
- L1: “Vamos a continuar con la siguiente fase.”
- L2: Workspace initially had no Git repository or source/test setup. The user chose to initialize Git; the local repository was initialized on `feature/core-foundation` before source changes.
- L3: Existing `spikes/etapa-0/` files are prior-stage evidence and are not part of this phase’s commits. No remote operations or dependency installation will be run.
- L4: The Engram mirror is pending: the memory store returned `unknown_project` for `cardinal`; keep the local task document authoritative and retry synchronization only when project identity is available.
- L5: Initial Core implementation and tests are complete. The staged candidate has 554 authored additions and exceeds the 400-line workload threshold; the user’s selected future PR strategy is recorded in L6.
- L6: The user selected “Stacked to main” for any eventual PRs. Record T1 and T2 as separate reviewable boundaries; do not create or publish PRs without explicit authorization.
- L7: `gentle-ai review mode status` reported RDD off via global preference; no native review or external action is authorized by this phase.
- L8: T1 was committed as `0364f75` (`feat(core): add profile and model registries`); T2 remains uncommitted on `feature/core-foundation`.
- L9: T2 was committed as `e0e2970` (`feat(core): add execution state and runtime ports`); `npm test` passed 13/13 before commit.
- L10: User authorized the next phase with “Continua”. Stage 2 begins on the existing local feature branch; the Engram mirror remains pending because the store still reports `cardinal` as unknown.
- L11: `npm test` passed 20/20. An isolated `OPENCODE_CONFIG_CONTENT` registration from a different working directory exposed `cardinal` as a primary agent and the bundled Skill path; no model was invoked.
- L12: A package-directory auto-discovery probe did not expose the agent; the absolute file-entry configuration probe did. The npm registry install command remains unverified and was not run because no remote package operation was authorized.
- L13: Independent verification found the README package-directory instructions inaccurate; README now documents direct file-entry local testing. The focused documentation recheck accepted the correction; the parent re-ran the direct-entrypoint probe and observed the agent and bundled Skill.
- L14: The attempted isolated package-directory test itself made no repository edits; its temporary directory was cleaned. A separate `git status` mistake from the parent directory was read-only; the fresh audit and explicit-path check found only the intended Stage 2 worktree changes.
- L15: Independent verification accepted the README correction but marked registry installation unverified; its own replay timed out without output. The parent spot-check passed through direct file-entry config, while the npm install remains deferred until publication.
- L16: User accepted continuing local development while deferring npm registry installation verification until publication; no registry, publish, push, or PR action is authorized.
- L17: `npm pack --dry-run --ignore-scripts --json --offline` listed the package entrypoint, Core, adapter, README, and bundled Skill; it created no tarball or registry request.
- L18: The final independent audit found no local code blocker; it left only the unpublished npm registry installation as deferred evidence. The direct entrypoint route was parent-verified, and README distinguishes it from the failed package-directory route.
- L19: Added a regression test for read-only `cardinal-init` and optional CodeGraph behavior; focused test passed, and the full suite passed 23/23.
