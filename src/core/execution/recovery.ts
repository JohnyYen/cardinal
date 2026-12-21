import { isNonEmptyString } from "../result.ts"
import {
  createExecutionSnapshot,
  EXECUTION_EVENT_TYPES,
  isExecutionApproval,
  isExecutionErrorRecord,
  isExecutionEvidence,
  isExecutionStatus,
  isExternalOperationRecord,
  isCommitReference,
  isTerminalWorkUnitStatus,
  isTimestamp,
  isWorkUnitResult,
  isWorkUnitSnapshot,
  isWorkUnitStatus,
  type CommitReference,
  type ExecutionApproval,
  type ExecutionErrorRecord,
  type ExecutionEvent,
  type ExecutionEvidence,
  type ExecutionSnapshot,
  type ExecutionStatus,
  type ExternalOperationRecord,
  type ExternalOperationStatus,
  type WorkUnitResult,
  type WorkUnitSnapshot,
} from "./snapshot.ts"
import {
  executionStateFailure,
  executionStateSuccess,
  type ExecutionStatePort,
  type ExecutionStateResult,
} from "./state.ts"

export type ExecutionRecoveryIssueCode =
  | "EVENT_SEQUENCE_GAP"
  | "DUPLICATE_EVENT"
  | "FOREIGN_EVENT"
  | "UNRECOGNIZED_EVENT"
  | "INVALID_EVENT_PAYLOAD"
  | "UNKNOWN_WORK_UNIT"
  | "UNKNOWN_APPROVAL"
  | "SNAPSHOT_AHEAD"
  | "SNAPSHOT_DIVERGED"
  | "STATUS_DIVERGED"
  | "COMPLETION_WITHOUT_START"
  | "CONFLICTING_OPERATION_STATUS"
  | "UNCONFIRMED_OPERATION"
  | "MISSING_EXECUTION_IDENTITY"

export interface ExecutionRecoveryIssue {
  readonly code: ExecutionRecoveryIssueCode
  readonly message: string
  readonly sequence?: number
  readonly workUnitId?: string
  readonly externalOperationId?: string
}

export interface UncertainExternalOperation {
  readonly operationId: string
  readonly kind: string
  readonly workUnitId?: string
  readonly recordedStatus: ExternalOperationStatus
  readonly reason: "started-without-outcome" | "unconfirmed-outcome"
}

export interface ExecutionRecoveryReport {
  readonly executionId: string
  readonly status: ExecutionStatus
  readonly snapshotSequence: number
  readonly eventSequence: number
  readonly consistent: boolean
  readonly finishedWorkUnits: readonly string[]
  readonly pendingWorkUnits: readonly string[]
  readonly failedWorkUnits: readonly string[]
  readonly interruptedWorkUnits: readonly string[]
  readonly blockedWorkUnits: readonly string[]
  readonly cancelledWorkUnits: readonly string[]
  readonly results: readonly WorkUnitResult[]
  readonly errors: readonly ExecutionErrorRecord[]
  readonly evidence: readonly ExecutionEvidence[]
  readonly approvals: readonly ExecutionApproval[]
  readonly pendingApprovals: readonly string[]
  readonly completedExternalOperations: readonly ExternalOperationRecord[]
  readonly failedExternalOperations: readonly ExternalOperationRecord[]
  readonly uncertainExternalOperations: readonly UncertainExternalOperation[]
  readonly commits: readonly CommitReference[]
  readonly issues: readonly ExecutionRecoveryIssue[]
  readonly safeToResume: boolean
  readonly nextActions: readonly string[]
  readonly reconciledSnapshot?: ExecutionSnapshot
}

export class ExecutionRecoveryService {
  private readonly state: ExecutionStatePort

  constructor(state: ExecutionStatePort) {
    this.state = state
  }

  async recover(executionId: string): Promise<ExecutionStateResult<ExecutionRecoveryReport>> {
    if (!isNonEmptyString(executionId)) {
      return executionStateFailure("INVALID_ARGUMENT", "An execution ID is required.")
    }

    const snapshot = await this.state.read(executionId)
    if (!snapshot.ok) return snapshot
    const events = await this.state.list(executionId)
    if (!events.ok) return events
    if (!snapshot.value && events.value.length === 0) {
      return executionStateFailure("NOT_FOUND", `Execution '${executionId}' has no snapshot or event history.`)
    }

    return executionStateSuccess(reconcileExecution(executionId, snapshot.value, events.value))
  }
}

export function reconcileExecution(
  executionId: string,
  snapshot: ExecutionSnapshot | undefined,
  events: readonly ExecutionEvent[],
): ExecutionRecoveryReport {
  const issues: ExecutionRecoveryIssue[] = []
  const confirmedEvents = confirmEventOrder(executionId, events, issues)
  const eventSequence = confirmedEvents.at(-1)?.sequence ?? 0
  const snapshotSequence = snapshot?.recovery.lastEventSequence ?? 0

  const units = new Map<string, WorkUnitSnapshot>()
  const results = new Map<string, WorkUnitResult>()
  const errors = new Map<string, ExecutionErrorRecord>()
  const approvals = new Map<string, ExecutionApproval>()
  const evidence = new Map<string, ExecutionEvidence>()
  const operations = new Map<string, ExternalOperationRecord>()
  const commits = new Map<string, CommitReference>()

  if (snapshot) {
    for (const unit of snapshot.workUnits) units.set(unit.id, unit)
    for (const result of snapshot.results) results.set(result.workUnitId, result)
    for (const error of snapshot.errors) errors.set(error.id, error)
    for (const approval of snapshot.approvals) approvals.set(approval.id, approval)
    for (const entry of snapshot.evidence) evidence.set(entry.id, entry)
    for (const operation of snapshot.externalOperations) operations.set(operation.id, operation)
    for (const commit of snapshot.commits) commits.set(commit.id, commit)
  }

  let profileId = snapshot?.profileId
  let objective = snapshot?.objective
  let recordedStatus: ExecutionStatus | undefined = snapshot?.status
  let recoveredAt = snapshot?.recovery.recoveredAt
  const confirmedOperationOutcomes = new Set<string>()

  for (const event of confirmedEvents) {
    const payload = eventPayload(event)

    switch (event.type) {
      case EXECUTION_EVENT_TYPES.created: {
        const plan = readCreatedPlan(executionId, payload)
        if (!plan) {
          invalidPayload(issues, event, "does not describe a valid execution plan")
          break
        }
        if (profileId === undefined) profileId = plan.profileId
        else if (profileId !== plan.profileId) {
          issues.push({
            code: "SNAPSHOT_DIVERGED",
            message: `Event '${event.id}' records profile '${plan.profileId}' but the snapshot has '${profileId}'.`,
            sequence: event.sequence,
          })
        }
        if (objective === undefined) objective = plan.objective
        else if (objective !== plan.objective) {
          issues.push({
            code: "SNAPSHOT_DIVERGED",
            message: `Event '${event.id}' records a different objective than the snapshot.`,
            sequence: event.sequence,
          })
        }
        if (units.size === 0) {
          for (const unit of plan.workUnits) units.set(unit.id, unit)
        } else if (planSignature([...units.values()]) !== planSignature(plan.workUnits)) {
          issues.push({
            code: "SNAPSHOT_DIVERGED",
            message: `Event '${event.id}' records a different work graph than the snapshot.`,
            sequence: event.sequence,
          })
        }
        break
      }

      case EXECUTION_EVENT_TYPES.statusChanged: {
        if (isExecutionStatus(payload.status)) recordedStatus = payload.status
        else invalidPayload(issues, event, "has no valid execution status")
        break
      }

      case EXECUTION_EVENT_TYPES.workUnitStatusChanged: {
        const unit = event.workUnitId === undefined ? undefined : units.get(event.workUnitId)
        if (!unit) {
          issues.push({
            code: "UNKNOWN_WORK_UNIT",
            message: `Event '${event.id}' references unknown work unit '${String(event.workUnitId)}'.`,
            sequence: event.sequence,
            ...(event.workUnitId === undefined ? {} : { workUnitId: event.workUnitId }),
          })
          break
        }
        if (!isWorkUnitStatus(payload.status)) {
          invalidPayload(issues, event, "has no valid work unit status")
          break
        }
        units.set(unit.id, Object.freeze({ ...unit, status: payload.status }))
        break
      }

      case EXECUTION_EVENT_TYPES.workUnitResultRecorded: {
        const result = payload.result
        if (!isWorkUnitResult(result)) {
          invalidPayload(issues, event, "has no valid work unit result")
          break
        }
        if (!units.has(result.workUnitId)) {
          issues.push({
            code: "UNKNOWN_WORK_UNIT",
            message: `Result '${result.workUnitId}' belongs to a work unit outside the execution.`,
            sequence: event.sequence,
            workUnitId: result.workUnitId,
          })
          break
        }
        results.set(result.workUnitId, result)
        break
      }

      case EXECUTION_EVENT_TYPES.workUnitErrorRecorded: {
        const error = payload.error
        if (!isExecutionErrorRecord(error)) {
          invalidPayload(issues, event, "has no valid execution error")
          break
        }
        errors.set(error.id, Object.freeze({ ...error, workUnitId: knownUnitId(units, error.workUnitId, issues, event) }))
        break
      }

      case EXECUTION_EVENT_TYPES.approvalRequested: {
        const approval = payload.approval
        if (!isExecutionApproval(approval)) {
          invalidPayload(issues, event, "has no valid approval")
          break
        }
        approvals.set(
          approval.id,
          Object.freeze({ ...approval, workUnitId: knownUnitId(units, approval.workUnitId, issues, event) }),
        )
        break
      }

      case EXECUTION_EVENT_TYPES.approvalDecided: {
        const approvalId = payload.approvalId
        const decision = payload.status
        const decidedAt = payload.decidedAt
        if (
          !isNonEmptyString(approvalId) ||
          (decision !== "approved" && decision !== "denied") ||
          !isTimestamp(decidedAt)
        ) {
          invalidPayload(issues, event, "has no valid approval decision")
          break
        }
        const approval = approvals.get(approvalId)
        if (!approval) {
          issues.push({
            code: "UNKNOWN_APPROVAL",
            message: `Event '${event.id}' decides unknown approval '${approvalId}'.`,
            sequence: event.sequence,
          })
          break
        }
        approvals.set(
          approvalId,
          Object.freeze({
            ...approval,
            status: decision,
            decidedAt,
            ...(isNonEmptyString(payload.decidedBy) ? { decidedBy: payload.decidedBy } : {}),
          }),
        )
        break
      }

      case EXECUTION_EVENT_TYPES.evidenceRecorded: {
        const entry = payload.evidence
        if (!isExecutionEvidence(entry)) {
          invalidPayload(issues, event, "has no valid evidence entry")
          break
        }
        evidence.set(entry.id, Object.freeze({ ...entry, workUnitId: knownUnitId(units, entry.workUnitId, issues, event) }))
        break
      }

      case EXECUTION_EVENT_TYPES.externalOperationStarted: {
        const operation = payload.operation
        if (!isExternalOperationRecord(operation) || operation.status !== "started") {
          invalidPayload(issues, event, "has no valid started external operation")
          break
        }
        const existing = operations.get(operation.id)
        if (existing && existing.status !== "started") {
          issues.push({
            code: "CONFLICTING_OPERATION_STATUS",
            message: `External operation '${operation.id}' restarts after being recorded as '${existing.status}'.`,
            sequence: event.sequence,
            externalOperationId: operation.id,
          })
        }
        operations.set(
          operation.id,
          Object.freeze({ ...operation, workUnitId: knownUnitId(units, operation.workUnitId, issues, event) }),
        )
        break
      }

      case EXECUTION_EVENT_TYPES.externalOperationFinished: {
        const operationId = payload.operationId
        const outcome = payload.status
        const finishedAt = payload.finishedAt
        if (
          !isNonEmptyString(operationId) ||
          (outcome !== "completed" && outcome !== "failed") ||
          !isTimestamp(finishedAt)
        ) {
          invalidPayload(issues, event, "has no valid external operation outcome")
          break
        }
        const operation = operations.get(operationId)
        if (!operation) {
          issues.push({
            code: "COMPLETION_WITHOUT_START",
            message: `Event '${event.id}' finishes external operation '${operationId}' without a recorded start.`,
            sequence: event.sequence,
            externalOperationId: operationId,
          })
          break
        }
        if (operation.status !== "started" && operation.status !== outcome) {
          issues.push({
            code: "CONFLICTING_OPERATION_STATUS",
            message: `External operation '${operationId}' was '${operation.status}' and is now '${outcome}'.`,
            sequence: event.sequence,
            externalOperationId: operationId,
          })
        }
        operations.set(
          operationId,
          Object.freeze({
            ...operation,
            status: outcome,
            finishedAt,
            ...(isNonEmptyString(payload.outcome) ? { outcome: payload.outcome } : {}),
          }),
        )
        confirmedOperationOutcomes.add(operationId)
        break
      }

      case EXECUTION_EVENT_TYPES.commitRecorded: {
        const commit = payload.commit
        if (!isCommitReference(commit)) {
          invalidPayload(issues, event, "has no valid commit reference")
          break
        }
        commits.set(commit.id, Object.freeze({ ...commit, workUnitId: knownUnitId(units, commit.workUnitId, issues, event) }))
        break
      }

      case EXECUTION_EVENT_TYPES.executionRecovered: {
        if (isTimestamp(payload.recoveredAt)) recoveredAt = payload.recoveredAt
        else invalidPayload(issues, event, "has no valid recovery timestamp")
        break
      }

      default:
        issues.push({
          code: "UNRECOGNIZED_EVENT",
          message: `Event '${event.id}' has unrecognized type '${event.type}'.`,
          sequence: event.sequence,
        })
    }
  }

  if (snapshot && snapshotSequence > eventSequence) {
    issues.push({
      code: "SNAPSHOT_AHEAD",
      message: `The snapshot records event sequence ${snapshotSequence} but the journal ends at ${eventSequence}.`,
    })
  }

  const orderedUnits = [...units.values()].sort((left, right) => left.id.localeCompare(right.id))
  const finishedWorkUnits: string[] = []
  const pendingWorkUnits: string[] = []
  const failedWorkUnits: string[] = []
  const interruptedWorkUnits: string[] = []
  const blockedWorkUnits: string[] = []
  const cancelledWorkUnits: string[] = []

  for (const unit of orderedUnits) {
    if (unit.status === "completed") finishedWorkUnits.push(unit.id)
    else if (unit.status === "failed") failedWorkUnits.push(unit.id)
    else if (unit.status === "running") interruptedWorkUnits.push(unit.id)
    else if (unit.status === "blocked") blockedWorkUnits.push(unit.id)
    else if (unit.status === "cancelled") cancelledWorkUnits.push(unit.id)
    else pendingWorkUnits.push(unit.id)
  }

  const orderedOperations = [...operations.values()].sort((left, right) => left.id.localeCompare(right.id))
  const completedExternalOperations: ExternalOperationRecord[] = []
  const failedExternalOperations: ExternalOperationRecord[] = []
  const uncertainExternalOperations: UncertainExternalOperation[] = []

  for (const operation of orderedOperations) {
    const confirmed = confirmedOperationOutcomes.has(operation.id)
    if (operation.status === "completed" && confirmed) {
      completedExternalOperations.push(operation)
      continue
    }
    if (operation.status === "failed" && confirmed) {
      failedExternalOperations.push(operation)
      continue
    }

    const reason = operation.status === "started" ? "started-without-outcome" : "unconfirmed-outcome"
    uncertainExternalOperations.push(
      Object.freeze({
        operationId: operation.id,
        kind: operation.kind,
        ...(operation.workUnitId === undefined ? {} : { workUnitId: operation.workUnitId }),
        recordedStatus: operation.status,
        reason,
      }),
    )
    if (operation.status !== "started") {
      issues.push({
        code: "UNCONFIRMED_OPERATION",
        message: `External operation '${operation.id}' is recorded as '${operation.status}' without a confirming event.`,
        externalOperationId: operation.id,
      })
    }
  }

  const orderedApprovals = [...approvals.values()].sort((left, right) => left.id.localeCompare(right.id))
  const pendingApprovals = orderedApprovals.filter((approval) => approval.status === "pending").map((approval) => approval.id)

  const resolved = resolveExecutionStatus(recordedStatus, orderedUnits)
  if (resolved.divergent) {
    issues.push({
      code: "STATUS_DIVERGED",
      message: `Recorded status '${String(recordedStatus)}' differs from the work graph status '${resolved.status}'.`,
    })
  }

  const reconciled = buildReconciledSnapshot({
    executionId,
    profileId,
    objective,
    status: resolved.status,
    units: orderedUnits,
    results: [...results.values()],
    errors: [...errors.values()],
    approvals: [...approvals.values()],
    evidence: [...evidence.values()],
    operations: [...operations.values()],
    commits: [...commits.values()],
    eventSequence,
    recoveredAt,
    issues,
  })

  const consistent = issues.length === 0
  const safeToResume = consistent && uncertainExternalOperations.length === 0
  const nextActions = buildNextActions({
    uncertainExternalOperations,
    failedExternalOperations,
    interruptedWorkUnits,
    pendingApprovals,
    pendingWorkUnits,
    issues,
    snapshotSequence,
    eventSequence,
    safeToResume,
    status: resolved.status,
  })

  return Object.freeze({
    executionId,
    status: resolved.status,
    snapshotSequence,
    eventSequence,
    consistent,
    finishedWorkUnits: Object.freeze(finishedWorkUnits),
    pendingWorkUnits: Object.freeze(pendingWorkUnits),
    failedWorkUnits: Object.freeze(failedWorkUnits),
    interruptedWorkUnits: Object.freeze(interruptedWorkUnits),
    blockedWorkUnits: Object.freeze(blockedWorkUnits),
    cancelledWorkUnits: Object.freeze(cancelledWorkUnits),
    results: Object.freeze([...results.values()].sort((left, right) => left.workUnitId.localeCompare(right.workUnitId))),
    errors: Object.freeze([...errors.values()].sort((left, right) => left.id.localeCompare(right.id))),
    evidence: Object.freeze([...evidence.values()].sort((left, right) => left.id.localeCompare(right.id))),
    approvals: Object.freeze(orderedApprovals),
    pendingApprovals: Object.freeze(pendingApprovals),
    completedExternalOperations: Object.freeze(completedExternalOperations),
    failedExternalOperations: Object.freeze(failedExternalOperations),
    uncertainExternalOperations: Object.freeze(uncertainExternalOperations),
    commits: Object.freeze([...commits.values()].sort((left, right) => left.id.localeCompare(right.id))),
    issues: Object.freeze(issues),
    safeToResume,
    nextActions: Object.freeze(nextActions),
    ...(reconciled === undefined ? {} : { reconciledSnapshot: reconciled }),
  })
}

function confirmEventOrder(
  executionId: string,
  events: readonly ExecutionEvent[],
  issues: ExecutionRecoveryIssue[],
): readonly ExecutionEvent[] {
  const sorted = [...events].sort((left, right) => left.sequence - right.sequence || left.id.localeCompare(right.id))
  const seenIds = new Set<string>()
  const seenSequences = new Set<number>()
  const confirmed: ExecutionEvent[] = []
  let expected = 1

  for (const event of sorted) {
    if (event.executionId !== executionId) {
      issues.push({
        code: "FOREIGN_EVENT",
        message: `Event '${event.id}' belongs to '${event.executionId}', not '${executionId}'.`,
        sequence: event.sequence,
      })
      continue
    }
    if (seenIds.has(event.id)) {
      issues.push({ code: "DUPLICATE_EVENT", message: `Event '${event.id}' is duplicated.`, sequence: event.sequence })
      continue
    }
    if (seenSequences.has(event.sequence)) {
      issues.push({
        code: "DUPLICATE_EVENT",
        message: `Sequence ${event.sequence} is used by more than one event.`,
        sequence: event.sequence,
      })
      continue
    }
    if (event.sequence !== expected) {
      issues.push({
        code: "EVENT_SEQUENCE_GAP",
        message: `Expected event sequence ${expected} but found ${event.sequence}.`,
        sequence: event.sequence,
      })
    }
    expected = event.sequence + 1
    seenIds.add(event.id)
    seenSequences.add(event.sequence)
    confirmed.push(event)
  }

  return Object.freeze(confirmed)
}

function eventPayload(event: ExecutionEvent): Record<string, unknown> {
  return typeof event.payload === "object" && event.payload !== null ? (event.payload as Record<string, unknown>) : {}
}

function readCreatedPlan(
  executionId: string,
  payload: Record<string, unknown>,
): { profileId: string; objective: string; workUnits: readonly WorkUnitSnapshot[] } | undefined {
  const { profileId, objective, workUnits } = payload
  if (
    !isNonEmptyString(profileId) ||
    !isNonEmptyString(objective) ||
    !Array.isArray(workUnits) ||
    !workUnits.every(isWorkUnitSnapshot)
  ) {
    return undefined
  }
  const validated = createExecutionSnapshot({ id: executionId, profileId, objective, status: "pending", workUnits })
  if (!validated.ok) return undefined
  return { profileId, objective, workUnits: validated.value.workUnits }
}

function planSignature(units: readonly WorkUnitSnapshot[]): string {
  return units
    .map((unit) => `${unit.id}|${unit.objective}|${unit.dependencies.join(",")}`)
    .sort()
    .join("\n")
}

function knownUnitId(
  units: Map<string, WorkUnitSnapshot>,
  workUnitId: string | undefined,
  issues: ExecutionRecoveryIssue[],
  event: ExecutionEvent,
): string | undefined {
  if (workUnitId === undefined || units.has(workUnitId)) return workUnitId
  issues.push({
    code: "UNKNOWN_WORK_UNIT",
    message: `Event '${event.id}' references unknown work unit '${workUnitId}'.`,
    sequence: event.sequence,
    workUnitId,
  })
  return undefined
}

function invalidPayload(issues: ExecutionRecoveryIssue[], event: ExecutionEvent, detail: string): void {
  issues.push({
    code: "INVALID_EVENT_PAYLOAD",
    message: `Event '${event.id}' (${event.type}) ${detail}.`,
    sequence: event.sequence,
  })
}

function deriveExecutionStatus(units: readonly WorkUnitSnapshot[]): ExecutionStatus {
  if (units.length === 0) return "pending"
  const statuses = units.map((unit) => unit.status)
  if (statuses.every((status) => status === "cancelled")) return "cancelled"
  if (statuses.some((status) => status === "running")) return "in_progress"
  if (statuses.every((status) => isTerminalWorkUnitStatus(status))) {
    return statuses.some((status) => status === "failed") ? "failed" : "completed"
  }
  if (statuses.some((status) => status === "blocked")) return "blocked"
  if (statuses.some((status) => status === "completed")) return "in_progress"
  return "pending"
}

function resolveExecutionStatus(
  recorded: ExecutionStatus | undefined,
  units: readonly WorkUnitSnapshot[],
): { readonly status: ExecutionStatus; readonly divergent: boolean } {
  const derived = deriveExecutionStatus(units)
  if (recorded === undefined) return { status: derived, divergent: false }

  const terminal = recorded === "completed" || recorded === "failed" || recorded === "cancelled"
  if (terminal) {
    if (recorded === "cancelled" || derived === recorded) return { status: recorded, divergent: false }
    return { status: derived, divergent: true }
  }
  if (derived === "completed" || derived === "failed" || derived === "cancelled") {
    return { status: derived, divergent: true }
  }
  return { status: recorded, divergent: false }
}

interface NextActionInput {
  readonly uncertainExternalOperations: readonly UncertainExternalOperation[]
  readonly failedExternalOperations: readonly ExternalOperationRecord[]
  readonly interruptedWorkUnits: readonly string[]
  readonly pendingApprovals: readonly string[]
  readonly pendingWorkUnits: readonly string[]
  readonly issues: readonly ExecutionRecoveryIssue[]
  readonly snapshotSequence: number
  readonly eventSequence: number
  readonly safeToResume: boolean
  readonly status: ExecutionStatus
}

function buildNextActions(input: NextActionInput): readonly string[] {
  const actions = new Set<string>()

  for (const operation of input.uncertainExternalOperations) {
    actions.add(
      operation.reason === "started-without-outcome"
        ? `Reconcile external operation '${operation.operationId}' (${operation.kind}): it started without a confirmed outcome; verify it before repeating it.`
        : `Reconcile external operation '${operation.operationId}' (${operation.kind}): its recorded outcome is not confirmed by the event history.`,
    )
  }
  for (const operation of input.failedExternalOperations) {
    actions.add(`Decide whether to retry or abandon failed external operation '${operation.id}'.`)
  }
  for (const workUnitId of input.interruptedWorkUnits) {
    actions.add(`Re-dispatch or fail interrupted work unit '${workUnitId}'.`)
  }
  for (const approvalId of input.pendingApprovals) {
    actions.add(`Resolve pending approval '${approvalId}'.`)
  }
  for (const issue of input.issues) {
    actions.add(`Investigate ${issue.code}: ${issue.message}`)
  }
  if (input.snapshotSequence < input.eventSequence) {
    actions.add(`Persist the reconciled snapshot at event sequence ${input.eventSequence}.`)
  }
  if (input.safeToResume && input.pendingWorkUnits.length > 0) {
    actions.add(`Resume pending work units: ${input.pendingWorkUnits.join(", ")}.`)
  }
  if (actions.size === 0) {
    actions.add(
      input.status === "completed"
        ? "Execution is complete; no recovery action is required."
        : "No recovery action is required.",
    )
  }

  return Object.freeze([...actions])
}

interface ReconciledInput {
  readonly executionId: string
  readonly profileId: string | undefined
  readonly objective: string | undefined
  readonly status: ExecutionStatus
  readonly units: readonly WorkUnitSnapshot[]
  readonly results: readonly WorkUnitResult[]
  readonly errors: readonly ExecutionErrorRecord[]
  readonly approvals: readonly ExecutionApproval[]
  readonly evidence: readonly ExecutionEvidence[]
  readonly operations: readonly ExternalOperationRecord[]
  readonly commits: readonly CommitReference[]
  readonly eventSequence: number
  readonly recoveredAt: string | undefined
  readonly issues: ExecutionRecoveryIssue[]
}

function buildReconciledSnapshot(input: ReconciledInput): ExecutionSnapshot | undefined {
  if (input.profileId === undefined || input.objective === undefined) {
    input.issues.push({
      code: "MISSING_EXECUTION_IDENTITY",
      message: "The execution profile and objective could not be reconstructed from the snapshot or event history.",
    })
    return undefined
  }

  const snapshot = createExecutionSnapshot({
    id: input.executionId,
    profileId: input.profileId,
    objective: input.objective,
    status: input.status,
    workUnits: input.units,
    results: input.results,
    errors: input.errors,
    approvals: input.approvals,
    evidence: input.evidence,
    externalOperations: input.operations,
    commits: input.commits,
    recovery: {
      lastEventSequence: input.eventSequence,
      ...(input.recoveredAt === undefined ? {} : { recoveredAt: input.recoveredAt }),
    },
  })

  if (!snapshot.ok) {
    input.issues.push({
      code: "SNAPSHOT_DIVERGED",
      message: `The reconciled execution state is invalid: ${snapshot.error.message}`,
    })
    return undefined
  }
  return snapshot.value
}
