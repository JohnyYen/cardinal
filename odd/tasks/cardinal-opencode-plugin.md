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
15. **S15 — Engineering lifecycle:** Implement the PRD Stage 3 requirement verbatim: “Implementar el ciclo de vida de ingeniería.” Keep the six lifecycle phases visible in the Engineering Profile prompt and related Skills.
16. **S16 — Initial Skill catalog:** Implement the PRD Stage 3 requirement verbatim: “Definir catálogo inicial de Skills.” Bundle original Skills for `in-your-own-words`, `sharpen`, `how`, `why`, `recall`, `teach`, `blast-radius`, `ketchup`, `architect`, `arena`, `swarm`, `interrogate`, `tdd`, `typescript-best-practices`, `no-comments`, `unslop`, `technical-writing`, `benchmark-checklist`, `figure-it-out`, `correct`, `learn`, `reframe`, `show-me-your-work`, `ai-slop-detection`, and `principle-registry`.
17. **S17 — Contextual activation:** Implement the PRD Stage 3 requirement verbatim: “Implementar activación contextual.” Do not load all Skills or principles by default; OpenCode's native description-driven loader handles runtime activation, while the Core registry resolves explicit intent tags and dependencies for orchestration consumers.
18. **S18 — Principles:** Implement the PRD Stage 3 requirement verbatim: “Incorporar principios.” Keep the 24 PRD principles in an on-demand registry and select only relevant entries.
19. **S19 — Planning and verification:** Implement the PRD Stage 3 requirement verbatim: “Integrar mecanismos de planificación y verificación.” Make `figure-it-out`, `tdd`, and `show-me-your-work` reusable Skills, while preserving evidence-based completion.
20. **S20 — Reference and MVP exclusions:** Preserve the PRD statement verbatim: “pstack es una fuente de referencia y aprendizaje, no una dependencia de ejecución.” Do not copy external Skills. `automate-me` and `make-bot-ui` remain outside MVP; formal-verification Skills are reserved for later, and `ketchup-video` is deferred until video/application-control scope exists.
21. **S21 — Spec Manager contract:** Implement PRD §9.8: `create`, `get`, `list`, `update`, `transition`, `validate`, and `reconcile`, with the normalized success/error result and the initial `SpecErrorCode` set. Keep the service independent of OpenCode.
22. **S22 — Spec documents and location:** Implement PRD §9.2–§9.3: project-root `specs/01-new`, `02-specifying`, `03-in-progress`, `04-integrated`; exactly `spec.md` and `phases.md` per change; lifecycle derived from location; no `status` field in `spec.md`; exceptional `blocked`/`cancelled` states stay inside documents.
23. **S23 — Lifecycle engine:** Implement PRD §9.4–§9.5: only normal transitions `new→specifying→in_progress→integrated` and controlled rollbacks `specifying→new`, `in_progress→specifying`; rollbacks require expected state, reason, validation, and operation logging; an integrated spec never reopens.
24. **S24 — Concurrency and recovery:** Implement PRD §9.10: optimistic document writes by hash/version, one exclusive lock per change, one active move, atomic rename when possible with verified fallback, unique operation IDs, and append-only events `started`, `validated`, `move_confirmed`, `completed`.
25. **S25 — Validation:** Implement PRD §9.8 `validate` levels `structure`, `schema`, `lifecycle`, `traceability`, and `full`; validation is read-only.
26. **S26 — Git integration:** Implement PRD §9.6: an `integrated` transition requires verification that the change is actually integrated into the configured target branch with recorded evidence; support merge/squash policy and never infer integration from a local commit or feature branch alone.
27. **S27 — Traceability and event history:** Implement PRD §9.7 and §9.10: stable requirement/phase/code/test/commit-evidence links and append-only operation history. Spec events are not Engram memory and are not stored as extra documents inside a spec.
28. **S28 — Reconciliation:** Implement PRD §9.8 and §9.10 `reconcile`: compare filesystem state with the last confirmed event, repair only safe inconsistencies, and return `RECOVERY_REQUIRED` when recovery cannot be guaranteed.
29. **S29 — Spec memory boundary:** Implement the PRD Stage 4 “Orchestration & Memory Integration” boundary through the existing Memory Manager/Engram port: spec-scoped memory identifies `project_id` and `spec_id`, never replaces spec documents or execution state, and never makes Engram a critical dependency. No direct Engram process or network call in this phase.
30. **S30 — Runtime exposure:** Expose Spec Manager operations to the CARDINAL profile through runtime-independent commands/ports without making the Core import OpenCode APIs. Keep `/cardinal-init` read-only until Feature Map formats are implemented in Stage 5.
31. **S31 — Feature Map location and schema:** Implement PRD §10.2–§10.3: one `feature-map.yaml` at the project root, oriented to product functionalities, compact, selectively loaded, and distinguishing confirmed, inferred, and pending information.
32. **S32 — Feature Map operations:** Implement PRD §10.4: `create`, `query`, `update`, and `validate`.
33. **S33 — Reference consistency:** Implement PRD §10.3 and §19.4: features reference components, entrypoints, rules, flows, and verifications; validation detects inconsistent or duplicate references without duplicating source documentation.
34. **S34 — CodeGraph complement:** Preserve PRD §10.5: Feature Map describes product functionality and CodeGraph describes code structure; neither is a mandatory dependency of the other.
35. **S35 — Engineering flow integration:** Implement PRD §10.3: the Engineering Profile loads the map selectively and updates it when functional behavior changes.
36. **S36 — Runtime exposure:** Register a CARDINAL Feature Map command/port while keeping Feature Map project-local and read-only `cardinal-init` behavior intact.
37. **S37 — Memory scopes and isolation:** Implement PRD §11.2–§11.3, FR-041–FR-043 and NFR-009: global, project, and spec memory; identify contexts by project and spec; never retrieve other specs indiscriminately.
38. **S38 — Memory Manager policy layer:** Implement PRD §11.5 and FR-044–FR-046: manage scope, contextual retrieval, storage coordination, transferable lessons, and promotion proposals without becoming another database or a critical Engram dependency.
39. **S39 — Engram MCP adapter:** Implement PRD §11.4, §9.9 and FR-064 using the installed Engram MCP tools (`mem_search`, `mem_save`, `mem_context`, `mem_current_project`), resolve the command from PATH or explicit options, normalize results/errors, and keep Engram optional.
40. **S40 — Controlled learning and promotion:** Implement PRD §11.6: `learn` identifies reusable lessons; promotion follows `spec → project → global` and global knowledge changes require approval under the `propose` policy.
41. **S41 — Separation of truth:** Preserve PRD §11.4 and §14.4, FR-045: Engram is durable knowledge, not Execution State, spec documents, a transactional spec log, or a code-copy repository.
42. **S42 — Memory verification:** Verify the memory policy with fakes and verify the Engram MCP protocol locally without performing real memory writes; report any unavailable integration honestly.
43. **S43 — CodeGraph detection and independence:** Implement PRD §12.3, FR-047 and FR-051: detect whether CodeGraph is available and whether the project is initialized, without making it a dependency of CARDINAL or CodeGraph.
44. **S44 — Controlled project initialization:** Implement PRD §12.4 and FR-048: expose initialization/indexing as an explicit operation separate from CARDINAL initialization, delegating to CodeGraph instead of building a second indexer.
45. **S45 — Query integration and normalization:** Implement PRD §12.2 and §12.5, FR-049: query CodeGraph when available, normalize its results, and keep errors/availability explicit.
46. **S46 — Native fallback:** Implement PRD §12.6 and FR-050: when CodeGraph is unavailable or uninitialized, explore with native project tools and never block a task solely for its absence.
47. **S47 — Optional MCP configuration:** Implement PRD §12 and FR-065: register CodeGraph MCP only when explicitly configured or detected, preserve existing entries, and do not start it automatically during plugin load.
48. **S48 — Evaluation and no duplicate indexer:** Implement PRD §12.7: record precision, coverage, context cost, performance, robustness, relationship quality, and practical utility as evaluation criteria; do not implement a second indexer.
49. **S49 — Runtime exposure:** Register a CARDINAL CodeGraph command/port while keeping project-local state and avoiding hardcoded machine paths or global config writes.
50. **S50 — Common application-control contract:** Implement PRD §13.1–§13.2: discover, launch, connect, observe, navigate, interact, verify, capture evidence, and cleanup as capabilities, not a rigid sequence shared by every environment.
51. **S51 — CLI/TUI adapter:** Implement the PRD §13.3 MVP priority for CLI/TUI: launch a bounded local process, observe its output and exit state, write input, verify an expectation, capture evidence, and clean up the session.
52. **S52 — UI/Browser adapter boundary:** Implement the PRD §13.3 MVP priority for UI/Browser through an injected browser-driver port, with navigation, interaction, observation, evidence, and cleanup; when no driver is installed, report unavailability without blocking other work.
53. **S53 — Reserved adapters:** Preserve PRD §13.3: Desktop and Mobile adapters are reserved for later and must not be claimed as implemented.
54. **S54 — Adapter selection and evidence:** Route sessions to their owning adapter, reject unsupported operations, bound timeouts, and return observable evidence rather than inferred success.
55. **S55 — Feature Map relationship:** Implement PRD §13.5: Feature Map identifies functionality while Application Control executes and verifies it; neither duplicates the other.
56. **S56 — Runtime exposure:** Register the CARDINAL Application Control Skill/command and Core exports without importing OpenCode APIs into the Core.

### Acceptance and checks
- Core and plugin modules execute under the available Node runtime without third-party installation.
- Tests pin registry behavior, deterministic resolution, invalid/duplicate registrations, and execution/event contract invariants through the public module APIs.
- The plugin registers the `cardinal` agent, commands, and bundled Skills without changing `default_agent` or writing to project/global user config.
- Existing MCP definitions remain unchanged; optional MCP configuration is added only through explicit plugin options.
- No persisted execution-state format, CodeGraph requirement, or Founder Profile is introduced.
- Spec Manager tests run against isolated temporary project roots and local temporary Git repositories; no real project files, global config, remote, or MCP process is touched.
- Every spec has exactly two documents; state is derived from its directory; invalid transitions, stale hashes, locks, and failed Git verification return the specified error without corrupting documents.
- Validation is read-only and every level is covered; reconciliation repairs only safe issues.
- Engram integration remains an optional port with no process or network dependency.
- Feature Map tests run against isolated temporary project roots; the real project map is never modified by tests.
- The Feature Map parser/serializer supports the documented compact YAML schema and rejects malformed or inconsistent maps.
- CodeGraph remains optional; Feature Map operations work with native file access only.
- Memory tests use fake providers and a fake local MCP server; no real memory is written or deleted.
- Scope identity is validated in the policy layer; Engram-side spec filtering uses the documented `org` convention `cardinal-spec:<specId>` and remains unverified against the real store until a safe project identity exists.
- The Engram command is resolved from PATH (or explicit options), never a hardcoded machine path; the adapter starts a local process only when a memory operation is explicitly invoked.
- CodeGraph tests use a fake command runner and an in-memory native reader; any real CodeGraph initialization is bounded to a temporary project, never this repository.
- CodeGraph detection is best-effort: an unavailable CLI or uninitialized project must return a normal fallback result, not throw.
- The command is resolved from PATH or explicit options; no CodeGraph package becomes a runtime dependency of CARDINAL.
- CLI/TUI tests spawn only short local Node scripts in temporary directories; browser tests use a fake driver and never open a real browser or network page.
- Application sessions are bounded and cleaned up; Desktop/Mobile remain unsupported.
- Test-first applies where a deterministic expected behavior exists: observe RED, implement GREEN, then refactor with tests green. `tsc` is unavailable; runtime tests do not substitute for static type checking.

### Assumptions
- The earlier Etapa 1 proposal is refined to “prepare” execution state with domain contracts; persistent storage is deferred because the PRD leaves event versioning and internal interfaces pending (§14.2, §23).
- Implementation uses dependency-free TypeScript ES modules and Node’s built-in test runner. No network calls, installs, publishing, or remote operations are authorized by this phase.
- A plugin’s global installation makes its agent and bundled Skills available across projects; project initialization itself remains separate.
- On OpenCode 1.19.5, direct `plugin` config entry for the package `index.ts` is verified; package-directory auto-discovery did not expose the agent, and the npm registry install command remains unverified until publishing/remote authorization.
- Forecast: Stage 1 has 554 authored additions; Stage 2 is expected to exceed 400 lines. T1/T2 and later plugin units are future stacked-to-main PR slices; only local work-unit commits are authorized, with no PR, push, or remote delivery.
- Stage 3 uses original Skills authored from the PRD only. The pstack repository has not been consulted because this phase is local-only; its comparative study remains pending until remote reading is explicitly authorized.
- The V1 adapter delegates runtime Skill discovery/activation to OpenCode's native loader; the Core SkillRegistry is an internal resolver and is not exposed as a custom tool in this phase.
- Stage 4 implements the Spec Manager Core with a filesystem adapter and an injectable Git-verification port; tests use local temporary Git repositories only. Engram stays behind a port because the memory store cannot resolve this project identity.
- `/cardinal-init` stays a read-only readiness command until Stage 5 defines the Feature Map format; spec creation is exposed through Spec Manager operations rather than writing project artifacts implicitly.
- Stage 4 is expected to exceed 400 lines and is split into bounded work units; the cached stacked-to-main delivery strategy applies without any PR or remote action.
- Stage 5 uses a dependency-free, documented YAML subset because no YAML library is installed; Feature Map files remain project-local and are never written to global memory.
- The Feature Map is an engineering index, not a replacement for spec documents, CodeGraph, or execution state.
- Engram 3.7.2 is installed and its MCP tool list was inspected read-only; no memory write is authorized until project identity ambiguity is resolved.
- Stage 6 uses an Engram MCP stdio client behind a Core memory provider port; tests exercise protocol behavior against a fake local MCP server, not the user memory store.
- Stage 6 is expected to exceed 400 lines and is split into bounded work units under the cached stacked-to-main strategy.
- CodeGraph 1.6.2 is installed; Cardinal has no `.codegraph/` index yet. Integration first implements detection/query/fallback and leaves indexing this repository as an explicit user operation.
- The MCP server for CodeGraph remains optional and is never started by the plugin at load; its configuration is only added when explicitly provided.
- Stage 7 is split into bounded work units under the cached stacked-to-main strategy.
- Stage 8 implements the common contract plus local CLI/TUI and a browser boundary; actual GUI automation depends on an external browser driver that is not installed here.
- The Cursor `control-ui`/`control-cli` references are not consulted in this local-only phase; no external code is copied.
- Stage 8 is split into bounded work units under the cached stacked-to-main strategy.

## Tasks
- T1 — Shared result/ID contracts, Engineering Profile registry, and Model Registry; S1–S4; inline; implementation and checks complete; commit: `0364f75`; Risk: none.
- T2 — Execution State domain/event/port contracts and policy/runtime boundaries; S5–S7; inline; implementation and checks complete; commit: `e0e2970`; Risk: none (no persisted format or external effects).
- T3 — Public-API behavior tests and full local verification; S1–S7; inline; complete; closeout commit: `2d01689`; RED: initial `node --test` failed on missing Core modules; GREEN: `npm test` passed 13/13; static typecheck unavailable (`tsc` not installed); Risk: none.
- T4 — V1 plugin entrypoint, config adapter, and globally selectable `cardinal` agent; S8–S9; inline; complete; commit: `a83fa21`; Risk: item 5 (registry installation proof deferred).
- T5 — Register package-bundled Skills globally and add provisional commands; S10–S12; inline; complete; commit: `a83fa21`; Risk: item 5 (global plugin configuration behavior).
- T6 — Preserve existing MCP settings and support explicitly configured optional servers; S13; inline; complete; commit: `a83fa21`; Risk: none (no MCP process starts during plugin load).
- T7 — Isolated global registration and independent read-only verification; S14; inline; direct entrypoint, bundled Skill, and package contents verified; registry install deferred by user until publication; commit: `a83fa21`; Risk: item 5.
- T8 — Core SkillRegistry, intent-tag resolver, dependency handling, and contextual activation tests; S15–S17; inline; implementation and focused tests complete; commit: `66ad7d1`; Risk: none.
- T9a — Problem-understanding and research Skills (`in-your-own-words` through `ketchup`); S16–S17; inline; complete; commit: `e1ced16`; Risk: none.
- T9b — Design and impact Skills (`blast-radius`, `architect`, `arena`, `swarm`, `interrogate`); S16–S17; inline; complete; commit: `2c4c2ed`; Risk: none.
- T9c — Testing and quality Skills (`tdd` through `benchmark-checklist`, plus `ai-slop-detection`); S16, S19; inline; complete; commit: `be27891`; Risk: none.
- T9d — Planning and engineering-evolution Skills (`figure-it-out` through `show-me-your-work`); S16, S19; inline; complete; commit: `45f742b`; Risk: none.
- T9e — Principle registry, built-in catalog resolver, and metadata completeness tests; S16–S18, S20; inline; complete; commit: `d094c78`; Risk: none.
- T10 — Engineering lifecycle prompt and contextual Skill activation guidance; S15, S17; inline; complete; commit: `3844d2f`; Risk: none.
- T11 — Full local tests, package-content check, and isolated OpenCode Skill discovery; S15–S20; inline; complete; evidence: 32/32 tests, offline package contents, and isolated OpenCode loading; code/test commit: `d094c78`; Risk: none.
- T12 — Spec contracts, lifecycle rules, document templates, and validation levels; S21–S23, S25; inline; complete; commit: `a0ac569`; Risk: none (isolated temp files only).
- T13 — Filesystem store with optimistic writes, per-change locks, and verified moves; S22, S24, S28; inline; complete; commit: `99064b3`; Risk: none (isolated temp files only).
- T14 — Spec Manager create/get/list/update/validate operations; S21–S25; inline; complete; commit: `3dd542d`; Risk: none.
- T15 — Transition, Git-verification, event-history, traceability, and reconcile operations; S23–S28; inline; complete; commits: `3dd542d`, `528e45b`, `c43c8cf`; Risk: item 3 (Git integration contract consumed by lifecycle) and item 5 (local Git CLI behavior).
- T16 — Runtime exposure, memory-boundary contracts, full local verification, and task closeout; S29–S30; inline; complete; commit: `2728b20`; Risk: none (no Engram process or remote call).
- T17 — Feature Map schema, compact YAML parser/serializer, and filesystem store; S31, S33–S34; inline; complete; commit: `08efdea`; Risk: none (isolated temp files only).
- T18 — Feature Map create/query/update/validate service and reference validation; S32–S33; inline; complete; commit: `49c7516`; Risk: none.
- T19 — Engineering workflow Skill, runtime command exposure, full local verification, and task closeout; S35–S36; inline; complete; commit: `d13b197`; verification: `npm test` 75/75; Risk: none.
- T20 — Memory contracts, scope isolation, provider/promotion policy, and manager tests; S37–S38, S40–S41; inline; complete; commit: `0b75810`; Risk: none.
- T21 — Engram MCP stdio client with bounded lifecycle and fake-server protocol tests; S39, S42; inline; complete; commit: `f782034`; Risk: item 5 (local MCP process behavior).
- T22 — Engram memory-provider mapping, Core exports, full local verification, and task closeout; S39–S42; inline; complete; commit: `e4ddd6b`; Risk: item 5 (real-store write integration deferred).
- T23 — Code-intelligence contracts, native fallback, and fallback tests; S43, S46, S48; inline; complete; commit: `fbb1f52`; Risk: none (in-memory reader).
- T24 — CodeGraph CLI adapter for detection, status, initialization, and normalized queries with fake-runner tests; S43–S45, S48; inline; complete; commit: `42dbf0d`; Risk: item 5 (local CLI behavior; real init deferred).
- T25 — Engineering Skill/command, Core exports, full local verification, and task closeout; S47–S49; inline; complete; commit: `482fdeb`; verification: `npm test` 99/99; Risk: item 5 (MCP configuration only, no process start).
- T26 — Application-control contracts, adapter registry, session routing, and unit tests; S50, S54–S55; inline; complete; commit: `186e432`; Risk: none.
- T27 — Bounded CLI/TUI process adapter with observation, interaction, evidence, timeout, and cleanup tests; S51, S54; inline; complete; commit: `0131494`; Risk: item 5 (local process lifecycle).
- T28 — Browser driver boundary, Application Control Skill/command, Core exports, full verification, and task closeout; S52–S56; inline; complete; commit: `3db47e0`; verification: `npm test` 107/107; Risk: item 5 (browser driver unavailable).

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
- L10: User authorized the next phase with “Continua”. Stage 2 began on the existing local feature branch; the Engram mirror remains pending because the store still reports `cardinal` as unknown.
- L11: `npm test` passed 20/20. An isolated `OPENCODE_CONFIG_CONTENT` registration from a different working directory exposed `cardinal` as a primary agent and the bundled Skill path; no model was invoked.
- L12: A package-directory auto-discovery probe did not expose the agent; the absolute file-entry configuration probe did. The npm registry install command remains unverified and was not run because no remote package operation was authorized.
- L13: Independent verification found the README package-directory instructions inaccurate; README now documents direct file-entry local testing. The focused documentation recheck accepted the correction; the parent re-ran the direct-entrypoint probe and observed the agent and bundled Skill.
- L14: The attempted isolated package-directory test itself made no repository edits; its temporary directory was cleaned. A separate `git status` mistake from the parent directory was read-only; the fresh audit and explicit-path check found only the intended Stage 2 worktree changes.
- L15: Independent verification accepted the README correction but marked registry installation unverified; its own replay timed out without output. The parent spot-check passed through direct file-entry config, while the npm install remains deferred until publication.
- L16: User accepted continuing local development while deferring npm registry installation verification until publication; no registry, publish, push, or PR action is authorized.
- L17: `npm pack --dry-run --ignore-scripts --json --offline` listed the package entrypoint, Core, adapter, README, and bundled Skill; it created no tarball or registry request.
- L18: Stage 2 was committed as `a83fa21` (`feat(plugin): add CARDINAL OpenCode foundation`); npm registry installation remains a release-time check accepted as deferred by the user.
- L19: The final independent audit found no local code blocker; it left only unpublished npm installation as deferred evidence. The parent verified the direct entrypoint route, and README distinguishes it from the failed package-directory route.
- L20: The read-only `cardinal-init` and optional CodeGraph regression probe passed; the full Stage 2 suite passed 23/23, and `npm pack --dry-run --offline` listed the package assets.
- L21: User instructed: “Cuando termines continua para la siguiente fase.” Stage 3 is authorized to continue locally.
- L22: The pstack repository has not been consulted; all Stage 3 Skills will be original adaptations of the PRD until remote reading is authorized.
- L23: SkillRegistry tests first failed on the missing module, then passed after implementation; the full local suite passed 32/32 after fixing a template-string backtick syntax error.
- L24: An isolated OpenCode agent-list probe from another working directory showed `cardinal` as primary and discovered both `blast-radius` and `principle-registry`; no model was invoked.
- L25: Stage 3 activation uses OpenCode's native Skill descriptions at runtime; the Core SkillRegistry remains a deterministic planning API and is not exposed as a custom tool in this phase.
- L26: The Core SkillRegistry focused suite passed 5/5 after the catalog integration test was separated into the package-Skills work unit.
- L27: T8 was committed as `66ad7d1` (`feat(core): add contextual Skill registry`); the package Skill catalog is the next work unit.
- L28: The Stage 3 package contains 26 global Skills (including `engineering-workflow` and `blast-radius`) and a local reference registry for all 24 PRD principles; no pstack content was copied.
- L29: `npm test` passed 32/32 and `npm pack --dry-run --ignore-scripts --json --offline` listed 42 distributable files, including all 26 `SKILL.md` files.
- L30: The isolated OpenCode 1.19.5 agent-list probe from another working directory exposed `cardinal`, `blast-radius`, and `principle-registry`; no model or external MCP process was invoked.
- L31: Stage 3 adds 1,286 authored lines across the catalog, Skill contracts, Core resolver, and tests; commits are split into five Skill work units plus prompt integration using the cached stacked-to-main strategy. No PR or remote action is involved now.
- L32: Stage 3 work-unit commits: `e1ced16` (discovery/research), `2c4c2ed` (design/impact), `be27891` (testing/quality), `45f742b` (planning/evolution), `d094c78` (principles/catalog validation), and `3844d2f` (profile prompt).
- L33: Final local verification passed: `npm test` 32/32; offline package dry-run included 42 files and 26 Skills; isolated OpenCode agent-list probing found `cardinal`, `blast-radius`, and `principle-registry` globally.
- L34: User said “Continua”. Stage 4 (Spec Manager) is authorized locally; scope now covers PRD §9 contracts, lifecycle, filesystem, Git verification, traceability, reconciliation, and memory boundary, with no remote, Engram process, or project-file mutation during tests.
- L35: Stage 4 work-unit commits: `a0ac569` (contracts/lifecycle/validation), `99064b3` (filesystem store), `3dd542d` (Spec Manager service), `528e45b` (Git verification adapter), `c43c8cf` (event journal), and `2728b20` (command facade/memory boundary).
- L36: Full local verification passed with `npm test`: 67/67 tests. Git integration was checked only against temporary local repositories; no remote, model, Engram process, or real global config was used.
- L37: An automatically generated `.atl/` Skill registry/cache appeared in the workspace during the session; it is not part of Stage 4 and was removed rather than committed.
- L38: User continued with “Continua”. Stage 5 (Feature Map) is authorized locally; its schema, four operations, reference checks, and project-local storage are being implemented without remote, CodeGraph, or real-project writes during tests.
- L39: Stage 5 work-unit commits: `08efdea` (schema/parser/store), `49c7516` (service), and `d13b197` (Skill/command/Core exports).
- L40: The Feature Map uses a documented compact YAML subset with JSON flow values; no third-party YAML dependency was installed.
- L41: Full local verification passed with `npm test`: 75/75 tests. The Map is project-local, CodeGraph remains optional, and tests wrote only to temporary directories.
- L42: User said “Vamos a integrar con engram”. Read-only inspection of Engram 3.7.2 confirmed its MCP `agent` profile exposes `mem_search`, `mem_save`, `mem_context`, `mem_current_project`, and related tools. No memory write or remote action is authorized in this phase.
- L43: Memory work-unit commits: `0b75810` (scope policy), `f782034` (bounded MCP stdio client), and `e4ddd6b` (Engram provider/exports).
- L44: The fake MCP server was moved from `test/fixtures/` to root `fixtures/` because `node --test` executed every `.mjs` under `test/`; the fixture now only runs when spawned by its client test.
- L45: Full local verification passed with `npm test`: 87/87 tests. A real read-only `mem_current_project` call through the new MCP client returned `project: cardinal`, `project_source: git_root`; no memory was written or deleted.
- L46: Engram write integration remains unverified pending explicit approval; the adapter’s spec isolation `org` convention also awaits real-store verification.
- L47: User said “Ok, vamos a integrar el codegraph”. CodeGraph 1.6.2 is installed; its CLI supports `status --json`, `query --json`, `explore`, and `init -y`. Cardinal is not yet indexed, so Stage 7 implements detection, optional initialization, normalized queries, and native fallback without requiring CodeGraph.
- L48: CodeGraph work-unit commits: `fbb1f52` (service/native fallback), `42dbf0d` (CLI adapter), and `482fdeb` (Skill/command/reader/Core exports).
- L49: Full local verification passed with `npm test`: 99/99 tests. The native reader test used a temporary directory, and CodeGraph CLI tests used a fake command runner.
- L50: A real read-only adapter check on this project returned CodeGraph `available: true`, version `1.6.2`, and `initialized: false`. No CodeGraph index was created; `codegraph init` remains an explicit user operation.
- L51: CodeGraph MCP configuration remains opt-in and is not started during plugin load; real query/init behavior against an indexed project remains an integration check for after the user authorizes indexing.
- L52: The user selected the installed CARDINAL agent in the current OpenCode instance; the active session now runs under the Engineering Profile. `npm test` passed 99/99. Stage 8 (Application Control) begins locally with no GUI driver, remote action, or external reference code.
- L53: Application Control work-unit commits: `186e432` (adapter registry/routing), `0131494` (bounded CLI process adapter), and `3db47e0` (browser boundary/Skill/command/Core exports).
- L54: Full local verification passed with `npm test`: 107/107 tests. CLI sessions ran only short local Node scripts; browser tests used an injected fake driver; no GUI, network page, or external application was opened.
- L55: Desktop and Mobile remain unimplemented, and the real UI/Browser path remains unverified until a browser driver is installed. The local CLI adapter did verify observation, interaction, evidence, timeout, and cleanup.
- L56: User said “Continua revisando”. A reliability review found and fixed lock-ownership loss, a concurrent-create cleanup race, unsafe MCP stdin writes, and aggregate discovery hiding available targets.
- L57: Review-fix commits: `42984ed` (spec lock/directory ownership), `0832ab0` (Engram MCP stdin), `abb6603` (Application Control discovery/stdin), and `e081d45` (packaged PRD/Feature Map schema).
- L58: Full local verification after fixes passed with `npm test`: 110/110 tests. Offline package inspection listed 75 files, including the referenced PRD and Feature Map schema.
- L59: The npm registry installation, real browser driver, real Engram writes, and CodeGraph indexing remain deferred external integration checks.
- L60: The concurrency review serialized Spec document updates under the per-change lock in `30d6c22`; the regression passed and the full suite then passed 111/111.
- L61: The user authorized publishing. `main` was fast-forwarded to the full work and pushed to the new GitHub repository; the repository was then made public at `https://github.com/JohnyYen/cardinal`.
- L62: npm publication is blocked by `ENEEDAUTH`; the user must authenticate this machine (`npm login`/`npm adduser`) before `npm publish` can be attempted. The package name `opencode-cardinal` returned 404 on the registry.
- L63: The playground repository was created at `/home/johny/Projects/personal/cardinal-playground` with `874b77e` (initial task app), `6058f61` (task removal), and `741fe73` (generated spec and Feature Map).
- L64: Playground checks passed for Feature Map create/query/validate, Spec Manager full lifecycle through Git-verified `integrated`, and Application Control CLI evidence plus browser `DRIVER_UNAVAILABLE`.
- L65: CodeGraph was explicitly initialized in the playground only: 4 files and 18 nodes were indexed, and real queries returned normalized symbols. This repository remains unindexed.
- L66: A real CodeGraph query exposed wrapped `{node: ...}` results that the adapter had not normalized; commit `ffe091a` fixes it and the full suite passed 111/111.
- L67: Engram read-only identity resolves `cardinal-playground` from `git_root`, but a controlled save was rejected with `unknown_project`; no memory record was created, so no cleanup was needed.
- L68: npm currently serves only the staging placeholder `opencode-cardinal@0.0.0-stage`; the real `0.1.0` package is not published. Publication was attempted after npm authentication and was blocked by `EOTP` (two-factor one-time password).
- L69: Package distribution metadata was completed in `69bad9f`: Apache-2.0 `LICENSE`, repository/homepage/bugs, keywords, Node engine, public `publishConfig`, and a `prepublishOnly` test. The full suite passed 111/111 and the offline package contained 76 files.
