import { createExecutionSnapshot, type ExecutionSnapshot } from "../execution/snapshot.ts"
import { isNonEmptyString, success } from "../result.ts"
import { toWorkUnitSnapshot } from "./work-unit.ts"
import {
  orchestrationFailure,
  type ExecutionProgress,
  type GraphSnapshotInput,
  type OrchestrationResult,
  type WorkGraph,
} from "./contracts.ts"

/**
 * Projects a work graph into the shared Execution State contract so a runtime
 * adapter can persist and resume it without a second state model.
 */
export function toExecutionSnapshot(
  graph: WorkGraph,
  input: GraphSnapshotInput,
): OrchestrationResult<ExecutionSnapshot> {
  if (!graph || !Array.isArray(graph.units) || graph.units.length === 0) {
    return orchestrationFailure("INVALID_ARGUMENT", "A work graph with at least one unit is required.")
  }
  if (!input || !isNonEmptyString(input.id)) {
    return orchestrationFailure("INVALID_ARGUMENT", "An execution snapshot requires an ID.")
  }

  const workUnits = graph.units.map((unit) => toWorkUnitSnapshot(unit, input.workUnitStatuses?.[unit.id] ?? "pending"))
  const snapshot = createExecutionSnapshot({
    id: input.id,
    profileId: graph.profileId,
    objective: graph.goal,
    status: input.status,
    workUnits,
  })
  if (!snapshot.ok) return orchestrationFailure("INVALID_ARGUMENT", snapshot.error.message)
  return success(snapshot.value)
}

/**
 * Summarizes a persisted execution for recovery (PRD §5.6): what finished, what
 * failed, what is running or blocked, and which pending units are ready again.
 */
export function executionProgress(snapshot: ExecutionSnapshot): ExecutionProgress {
  const completed = new Set(snapshot.workUnits.filter((unit) => unit.status === "completed").map((unit) => unit.id))
  const byStatus = (status: string): string[] =>
    snapshot.workUnits.filter((unit) => unit.status === status).map((unit) => unit.id)

  const ready = snapshot.workUnits
    .filter(
      (unit) =>
        (unit.status === "ready" || unit.status === "pending") &&
        unit.dependencies.every((dependency) => completed.has(dependency)),
    )
    .map((unit) => unit.id)

  return Object.freeze({
    completed: Object.freeze([...completed]),
    failed: Object.freeze(byStatus("failed")),
    cancelled: Object.freeze(byStatus("cancelled")),
    running: Object.freeze(byStatus("running")),
    blocked: Object.freeze(byStatus("blocked")),
    pending: Object.freeze(byStatus("pending")),
    ready: Object.freeze(ready),
  })
}
