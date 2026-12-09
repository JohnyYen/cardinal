import { failure, isNonEmptyString, isStringList, success, type Result } from "../result.ts"

export type ExecutionStatus = "pending" | "in_progress" | "blocked" | "completed" | "failed" | "cancelled"
export type WorkUnitStatus = "pending" | "ready" | "running" | "blocked" | "completed" | "failed" | "cancelled"

export interface WorkUnitSnapshot {
  readonly id: string
  readonly objective: string
  readonly owner: string
  readonly dependencies: readonly string[]
  readonly inputs: readonly string[]
  readonly expectedResult: string
  readonly donePredicate: string
  readonly requiredEvidence: readonly string[]
  readonly restrictions: readonly string[]
  readonly status: WorkUnitStatus
}

export interface ExecutionSnapshotInput {
  readonly id: string
  readonly profileId: string
  readonly objective: string
  readonly status: ExecutionStatus
  readonly workUnits: readonly WorkUnitSnapshot[]
}

export interface ExecutionSnapshot extends ExecutionSnapshotInput {}

export interface ExecutionEvent {
  readonly id: string
  readonly executionId: string
  readonly sequence: number
  readonly occurredAt: string
  readonly type: string
  readonly workUnitId?: string
  readonly payload?: Readonly<Record<string, unknown>>
}

export interface ExecutionEventInput extends ExecutionEvent {}

export interface ExecutionSnapshotStore {
  read(executionId: string): Promise<ExecutionSnapshot | undefined>
  write(snapshot: ExecutionSnapshot): Promise<void>
}

export interface ExecutionEventJournal {
  append(event: ExecutionEvent): Promise<void>
  list(executionId: string): Promise<readonly ExecutionEvent[]>
}

export interface ExecutionStatePort extends ExecutionSnapshotStore, ExecutionEventJournal {}

export function createExecutionEvent(input: ExecutionEventInput): Result<ExecutionEvent> {
  if (
    !input ||
    !isNonEmptyString(input.id) ||
    !isNonEmptyString(input.executionId) ||
    !Number.isSafeInteger(input.sequence) ||
    input.sequence < 1 ||
    !isNonEmptyString(input.occurredAt) ||
    !Number.isFinite(Date.parse(input.occurredAt)) ||
    !isNonEmptyString(input.type) ||
    (input.workUnitId !== undefined && !isNonEmptyString(input.workUnitId)) ||
    (input.payload !== undefined && !isRecord(input.payload))
  ) {
    return failure("INVALID_ARGUMENT", "Execution event requires valid IDs, a positive sequence, timestamp, and type.")
  }

  return success(
    Object.freeze({
      ...input,
      ...(input.payload ? { payload: Object.freeze({ ...input.payload }) } : {}),
    }),
  )
}

export function createExecutionSnapshot(input: ExecutionSnapshotInput): Result<ExecutionSnapshot> {
  if (
    !input ||
    !isNonEmptyString(input.id) ||
    !isNonEmptyString(input.profileId) ||
    !isNonEmptyString(input.objective) ||
    !isExecutionStatus(input.status) ||
    !Array.isArray(input.workUnits)
  ) {
    return failure("INVALID_ARGUMENT", "Execution snapshot requires identifiers, objective, status, and work units.")
  }

  const ids = new Set<string>()
  for (const workUnit of input.workUnits) {
    if (!isValidWorkUnit(workUnit)) {
      return failure("INVALID_ARGUMENT", "Each work unit requires its objective, owner, completion predicate, and lists.")
    }
    if (ids.has(workUnit.id)) return failure("DUPLICATE_ID", `Work unit '${workUnit.id}' is duplicated.`)
    ids.add(workUnit.id)
  }

  for (const workUnit of input.workUnits) {
    for (const dependency of workUnit.dependencies) {
      if (!ids.has(dependency) || dependency === workUnit.id) {
        return failure("INVALID_DEPENDENCY", `Work unit '${workUnit.id}' has an invalid dependency '${dependency}'.`)
      }
    }
  }

  const workUnits = input.workUnits.map((workUnit) =>
    Object.freeze({
      ...workUnit,
      dependencies: Object.freeze([...workUnit.dependencies]),
      inputs: Object.freeze([...workUnit.inputs]),
      requiredEvidence: Object.freeze([...workUnit.requiredEvidence]),
      restrictions: Object.freeze([...workUnit.restrictions]),
    }),
  )

  return success(Object.freeze({ ...input, workUnits: Object.freeze(workUnits) }))
}

function isExecutionStatus(value: unknown): value is ExecutionStatus {
  return ["pending", "in_progress", "blocked", "completed", "failed", "cancelled"].includes(String(value))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isWorkUnitStatus(value: unknown): value is WorkUnitStatus {
  return ["pending", "ready", "running", "blocked", "completed", "failed", "cancelled"].includes(String(value))
}

function isValidWorkUnit(value: unknown): value is WorkUnitSnapshot {
  if (!value || typeof value !== "object") return false
  const unit = value as WorkUnitSnapshot
  return (
    isNonEmptyString(unit.id) &&
    isNonEmptyString(unit.objective) &&
    isNonEmptyString(unit.owner) &&
    isStringList(unit.dependencies) &&
    isStringList(unit.inputs) &&
    isNonEmptyString(unit.expectedResult) &&
    isNonEmptyString(unit.donePredicate) &&
    isStringList(unit.requiredEvidence) &&
    isStringList(unit.restrictions) &&
    isWorkUnitStatus(unit.status)
  )
}
