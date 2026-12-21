import { failure, isNonEmptyString, isStringList, success, type Result } from "../result.ts"

export const EXECUTION_STATUSES = ["pending", "in_progress", "blocked", "completed", "failed", "cancelled"] as const
export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number]

export const WORK_UNIT_STATUSES = ["pending", "ready", "running", "blocked", "completed", "failed", "cancelled"] as const
export type WorkUnitStatus = (typeof WORK_UNIT_STATUSES)[number]

export const TERMINAL_WORK_UNIT_STATUSES = ["completed", "failed", "cancelled"] as const

export const APPROVAL_STATUSES = ["pending", "approved", "denied"] as const
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number]

export const EXTERNAL_OPERATION_STATUSES = ["started", "completed", "failed"] as const
export type ExternalOperationStatus = (typeof EXTERNAL_OPERATION_STATUSES)[number]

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

export interface WorkUnitResult {
  readonly workUnitId: string
  readonly summary: string
  readonly detail?: string
  readonly evidenceIds?: readonly string[]
  readonly producedAt: string
}

export interface ExecutionErrorRecord {
  readonly id: string
  readonly workUnitId?: string
  readonly externalOperationId?: string
  readonly code: string
  readonly message: string
  readonly retryable: boolean
  readonly occurredAt: string
}

export interface ExecutionApproval {
  readonly id: string
  readonly workUnitId?: string
  readonly reason: string
  readonly status: ApprovalStatus
  readonly requestedAt: string
  readonly decidedAt?: string
  readonly decidedBy?: string
}

export interface ExecutionEvidence {
  readonly id: string
  readonly workUnitId?: string
  readonly kind: string
  readonly reference: string
  readonly description?: string
  readonly capturedAt: string
}

export interface ExternalOperationRecord {
  readonly id: string
  readonly workUnitId?: string
  readonly kind: string
  readonly description: string
  readonly status: ExternalOperationStatus
  readonly startedAt: string
  readonly finishedAt?: string
  readonly outcome?: string
  readonly evidenceId?: string
}

export interface CommitReference {
  readonly id: string
  readonly workUnitId?: string
  readonly reference: string
  readonly message?: string
  readonly recordedAt: string
}

export interface ExecutionRecoveryInfo {
  readonly lastEventSequence: number
  readonly recoveredAt?: string
  readonly notes?: readonly string[]
}

export interface ExecutionSnapshotInput {
  readonly id: string
  readonly profileId: string
  readonly objective: string
  readonly status: ExecutionStatus
  readonly workUnits: readonly WorkUnitSnapshot[]
  readonly results?: readonly WorkUnitResult[]
  readonly errors?: readonly ExecutionErrorRecord[]
  readonly approvals?: readonly ExecutionApproval[]
  readonly evidence?: readonly ExecutionEvidence[]
  readonly externalOperations?: readonly ExternalOperationRecord[]
  readonly commits?: readonly CommitReference[]
  readonly recovery?: ExecutionRecoveryInfo
}

export interface ExecutionSnapshot extends ExecutionSnapshotInput {
  readonly results: readonly WorkUnitResult[]
  readonly errors: readonly ExecutionErrorRecord[]
  readonly approvals: readonly ExecutionApproval[]
  readonly evidence: readonly ExecutionEvidence[]
  readonly externalOperations: readonly ExternalOperationRecord[]
  readonly commits: readonly CommitReference[]
  readonly recovery: ExecutionRecoveryInfo
}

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

export const EXECUTION_EVENT_TYPES = Object.freeze({
  created: "execution.created",
  statusChanged: "execution.status-changed",
  workUnitStatusChanged: "work-unit.status-changed",
  workUnitResultRecorded: "work-unit.result-recorded",
  workUnitErrorRecorded: "work-unit.error-recorded",
  approvalRequested: "approval.requested",
  approvalDecided: "approval.decided",
  evidenceRecorded: "evidence.recorded",
  externalOperationStarted: "external-operation.started",
  externalOperationFinished: "external-operation.finished",
  commitRecorded: "commit.recorded",
  executionRecovered: "execution.recovered",
} as const)

export type ExecutionEventType = (typeof EXECUTION_EVENT_TYPES)[keyof typeof EXECUTION_EVENT_TYPES]

export function createExecutionEvent(input: ExecutionEventInput): Result<ExecutionEvent> {
  if (
    !input ||
    !isNonEmptyString(input.id) ||
    !isNonEmptyString(input.executionId) ||
    !Number.isSafeInteger(input.sequence) ||
    input.sequence < 1 ||
    !isTimestamp(input.occurredAt) ||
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

export function nextExecutionSequence(events: readonly ExecutionEvent[]): number {
  return events.reduce((next, event) => Math.max(next, event.sequence + 1), 1)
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
    if (!isWorkUnitSnapshot(workUnit)) {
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

  const results = input.results ?? []
  const errors = input.errors ?? []
  const approvals = input.approvals ?? []
  const evidence = input.evidence ?? []
  const externalOperations = input.externalOperations ?? []
  const commits = input.commits ?? []
  const recovery = input.recovery ?? { lastEventSequence: 0 }

  if (!Array.isArray(results) || !results.every(isWorkUnitResult)) {
    return failure("INVALID_ARGUMENT", "Each result requires a work unit, summary, and timestamp.")
  }
  if (!Array.isArray(errors) || !errors.every(isExecutionErrorRecord)) {
    return failure("INVALID_ARGUMENT", "Each error requires an ID, code, message, retryable flag, and timestamp.")
  }
  if (!Array.isArray(approvals) || !approvals.every(isExecutionApproval)) {
    return failure("INVALID_ARGUMENT", "Each approval requires an ID, reason, status, and timestamp.")
  }
  if (!Array.isArray(evidence) || !evidence.every(isExecutionEvidence)) {
    return failure("INVALID_ARGUMENT", "Each evidence entry requires an ID, kind, reference, and timestamp.")
  }
  if (!Array.isArray(externalOperations) || !externalOperations.every(isExternalOperationRecord)) {
    return failure("INVALID_ARGUMENT", "Each external operation requires an ID, kind, description, status, and timestamps.")
  }
  if (!Array.isArray(commits) || !commits.every(isCommitReference)) {
    return failure("INVALID_ARGUMENT", "Each commit reference requires an ID, reference, and timestamp.")
  }
  if (!isExecutionRecoveryInfo(recovery)) {
    return failure("INVALID_ARGUMENT", "Recovery info requires a non-negative last event sequence and a valid timestamp.")
  }

  const resultUnits = new Set(results.map((result) => result.workUnitId))
  if (resultUnits.size !== results.length) {
    return failure("DUPLICATE_ID", "Only one result per work unit is allowed.")
  }
  for (const result of results) {
    if (!ids.has(result.workUnitId)) {
      return failure("DEPENDENCY_NOT_FOUND", `Result references unknown work unit '${result.workUnitId}'.`)
    }
  }

  for (const [label, records] of [
    ["error", errors],
    ["approval", approvals],
    ["evidence", evidence],
    ["external operation", externalOperations],
    ["commit", commits],
  ] as const) {
    const duplicate = duplicateId(records)
    if (duplicate) return failure("DUPLICATE_ID", `The ${label} '${duplicate}' is duplicated.`)
  }

  for (const record of [...errors, ...approvals, ...evidence, ...externalOperations, ...commits]) {
    if (record.workUnitId !== undefined && !ids.has(record.workUnitId)) {
      return failure("DEPENDENCY_NOT_FOUND", `Record references unknown work unit '${record.workUnitId}'.`)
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

  return success(
    Object.freeze({
      ...input,
      workUnits: Object.freeze(workUnits),
      results: Object.freeze(
        results.map((result) =>
          Object.freeze({
            ...result,
            ...(result.evidenceIds === undefined ? {} : { evidenceIds: Object.freeze([...result.evidenceIds]) }),
          }),
        ),
      ),
      errors: Object.freeze(errors.map((error) => Object.freeze({ ...error }))),
      approvals: Object.freeze(approvals.map((approval) => Object.freeze({ ...approval }))),
      evidence: Object.freeze(evidence.map((entry) => Object.freeze({ ...entry }))),
      externalOperations: Object.freeze(externalOperations.map((operation) => Object.freeze({ ...operation }))),
      commits: Object.freeze(commits.map((commit) => Object.freeze({ ...commit }))),
      recovery: Object.freeze({
        ...recovery,
        ...(recovery.notes === undefined ? {} : { notes: Object.freeze([...recovery.notes]) }),
      }),
    }),
  )
}

export function isExecutionStatus(value: unknown): value is ExecutionStatus {
  return typeof value === "string" && (EXECUTION_STATUSES as readonly string[]).includes(value)
}

export function isWorkUnitStatus(value: unknown): value is WorkUnitStatus {
  return typeof value === "string" && (WORK_UNIT_STATUSES as readonly string[]).includes(value)
}

export function isTerminalWorkUnitStatus(value: WorkUnitStatus): boolean {
  return (TERMINAL_WORK_UNIT_STATUSES as readonly string[]).includes(value)
}

export function isApprovalStatus(value: unknown): value is ApprovalStatus {
  return typeof value === "string" && (APPROVAL_STATUSES as readonly string[]).includes(value)
}

export function isExternalOperationStatus(value: unknown): value is ExternalOperationStatus {
  return typeof value === "string" && (EXTERNAL_OPERATION_STATUSES as readonly string[]).includes(value)
}

export function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && Number.isFinite(Date.parse(value))
}

export function isWorkUnitSnapshot(value: unknown): value is WorkUnitSnapshot {
  if (!isRecord(value)) return false
  const unit = value as unknown as WorkUnitSnapshot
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

export function isWorkUnitResult(value: unknown): value is WorkUnitResult {
  if (!isRecord(value)) return false
  const result = value as unknown as WorkUnitResult
  return (
    isNonEmptyString(result.workUnitId) &&
    isNonEmptyString(result.summary) &&
    (result.detail === undefined || typeof result.detail === "string") &&
    (result.evidenceIds === undefined || isStringList(result.evidenceIds)) &&
    isTimestamp(result.producedAt)
  )
}

export function isExecutionErrorRecord(value: unknown): value is ExecutionErrorRecord {
  if (!isRecord(value)) return false
  const error = value as unknown as ExecutionErrorRecord
  return (
    isNonEmptyString(error.id) &&
    (error.workUnitId === undefined || isNonEmptyString(error.workUnitId)) &&
    (error.externalOperationId === undefined || isNonEmptyString(error.externalOperationId)) &&
    isNonEmptyString(error.code) &&
    isNonEmptyString(error.message) &&
    typeof error.retryable === "boolean" &&
    isTimestamp(error.occurredAt)
  )
}

export function isExecutionApproval(value: unknown): value is ExecutionApproval {
  if (!isRecord(value)) return false
  const approval = value as unknown as ExecutionApproval
  return (
    isNonEmptyString(approval.id) &&
    (approval.workUnitId === undefined || isNonEmptyString(approval.workUnitId)) &&
    isNonEmptyString(approval.reason) &&
    isApprovalStatus(approval.status) &&
    isTimestamp(approval.requestedAt) &&
    (approval.decidedAt === undefined || isTimestamp(approval.decidedAt)) &&
    (approval.decidedBy === undefined || isNonEmptyString(approval.decidedBy))
  )
}

export function isExecutionEvidence(value: unknown): value is ExecutionEvidence {
  if (!isRecord(value)) return false
  const evidence = value as unknown as ExecutionEvidence
  return (
    isNonEmptyString(evidence.id) &&
    (evidence.workUnitId === undefined || isNonEmptyString(evidence.workUnitId)) &&
    isNonEmptyString(evidence.kind) &&
    isNonEmptyString(evidence.reference) &&
    (evidence.description === undefined || typeof evidence.description === "string") &&
    isTimestamp(evidence.capturedAt)
  )
}

export function isExternalOperationRecord(value: unknown): value is ExternalOperationRecord {
  if (!isRecord(value)) return false
  const operation = value as unknown as ExternalOperationRecord
  return (
    isNonEmptyString(operation.id) &&
    (operation.workUnitId === undefined || isNonEmptyString(operation.workUnitId)) &&
    isNonEmptyString(operation.kind) &&
    isNonEmptyString(operation.description) &&
    isExternalOperationStatus(operation.status) &&
    isTimestamp(operation.startedAt) &&
    (operation.status === "started" || isTimestamp(operation.finishedAt)) &&
    (operation.finishedAt === undefined || isTimestamp(operation.finishedAt)) &&
    (operation.outcome === undefined || typeof operation.outcome === "string") &&
    (operation.evidenceId === undefined || isNonEmptyString(operation.evidenceId))
  )
}

export function isCommitReference(value: unknown): value is CommitReference {
  if (!isRecord(value)) return false
  const commit = value as unknown as CommitReference
  return (
    isNonEmptyString(commit.id) &&
    (commit.workUnitId === undefined || isNonEmptyString(commit.workUnitId)) &&
    isNonEmptyString(commit.reference) &&
    (commit.message === undefined || typeof commit.message === "string") &&
    isTimestamp(commit.recordedAt)
  )
}

export function isExecutionRecoveryInfo(value: unknown): value is ExecutionRecoveryInfo {
  if (!isRecord(value)) return false
  const recovery = value as unknown as ExecutionRecoveryInfo
  return (
    Number.isSafeInteger(recovery.lastEventSequence) &&
    recovery.lastEventSequence >= 0 &&
    (recovery.recoveredAt === undefined || isTimestamp(recovery.recoveredAt)) &&
    (recovery.notes === undefined || isStringList(recovery.notes))
  )
}

function duplicateId(records: readonly { readonly id: string }[]): string | undefined {
  const seen = new Set<string>()
  for (const record of records) {
    if (seen.has(record.id)) return record.id
    seen.add(record.id)
  }
  return undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
