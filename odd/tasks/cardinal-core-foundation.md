# Cardinal Core Foundation
Objective: Establish the runtime-independent Engineering Core for CARDINAL.
Branch: `feature/core-foundation` | Delivery: `ask-on-risk` | Chain: `stacked-to-main` | Test runner: `node --test` (Node v26.4; native TS type stripping; no static type checker installed)

## Specs
1. **S1 — Core structure:** Implement the Stage 1 requirement verbatim: “Establecer estructura del Core.” Keep domain modules independent of OpenCode-specific APIs, as required by NFR-001.
2. **S2 — Shared contracts:** Implement the Stage 1 requirement verbatim: “Definir contratos compartidos.” Use explicit success/error results and stable identifiers; do not introduce runtime dependencies.
3. **S3 — Engineering profile:** Implement the Stage 1 requirement verbatim: “Implementar Profile Management para Engineering.” The registry supports registering and resolving the Engineering profile and keeps profile-owned rules/capabilities separate, covering FR-002 through FR-006. Founder Profile remains out of scope.
4. **S4 — Model registry:** Implement the Stage 1 requirement verbatim: “Implementar Model Registry.” Register model metadata, capabilities and task associations, and resolve only from explicit registration data, covering FR-020 through FR-023.
5. **S5 — Execution State preparation:** Implement the Stage 1 requirement verbatim: “Preparar Execution State.” Define execution, work-unit, snapshot and append-only event contracts in line with §14.2–14.4. This stage does not persist data; filesystem persistence and its versioned format remain deferred until a dedicated adapter phase.
6. **S6 — Runtime boundary:** Implement the Stage 1 requirement verbatim: “Definir el contrato de integración con OpenCode.” Keep the Core free of OpenCode imports; describe runtime integration through ports, covering NFR-001 and FR-061–FR-062.
7. **S7 — Policy foundation:** Establish the Stage 1 Core boundary for the §4.2 component “Policy Management | Aplicar permisos, aprobaciones y restricciones” and the hybrid approval policy in §6.1. Define decisions/contracts only; do not invent operation classifications or auto-approval rules.

### Acceptance and checks
- Core modules execute under the available Node runtime without third-party installation.
- Tests pin registry behavior, deterministic resolution, invalid/duplicate registrations, and execution/event contract invariants through the public module APIs.
- No concrete OpenCode adapter, persisted execution-state format, external MCP process, or Founder Profile is introduced in this stage.
- Test-first applies where a deterministic expected behavior exists: observe RED, implement GREEN, then refactor with tests green. `tsc` is unavailable; runtime tests do not substitute for static type checking.

### Assumptions
- The earlier Etapa 1 proposal is refined to “prepare” execution state with domain contracts; persistent storage is deferred because the PRD leaves event versioning and internal interfaces pending (§14.2, §23).
- Initial implementation uses dependency-free TypeScript ES modules and Node’s built-in test runner. No network calls, installs, publishing, or remote operations are authorized by this phase.
- Forecast: 554 authored additions, above the 400-line review-workload threshold. T1 and T2 are the future stacked-to-main PR slices; only local work-unit commits are authorized now, with no PR, push, or remote delivery.

## Tasks
- T1 — Shared result/ID contracts, Engineering Profile registry, and Model Registry; S1–S4; inline; implementation and checks complete; commit: `0364f75`; Risk: none.
- T2 — Execution State domain/event/port contracts and policy/runtime boundaries; S5–S7; inline; implementation and checks complete; commit: `e0e2970`; Risk: none (no persisted format or external effects).
- T3 — Public-API behavior tests and full local verification; S1–S7; inline; complete; closeout commit: `2d01689`; RED: initial `node --test` failed on missing Core modules; GREEN: `npm test` passed 13/13; static typecheck unavailable (`tsc` not installed); Risk: none.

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
