import type { ExecutionSnapshot, ExecutionStatus, WorkUnitStatus } from "../execution/snapshot.ts"
import { isNonEmptyString, success } from "../result.ts"
import { checkExecutionApproval } from "./approval.ts"
import { consolidateWorkGraph, evaluateCompletion } from "./consolidation.ts"
import {
  WORK_UNIT_OUTCOMES,
  orchestrationFailure,
  type ApprovalCheck,
  type ConsolidationReport,
  type DonePredicateVerifier,
  type OrchestrationPorts,
  type OrchestrationRequest,
  type OrchestrationResult,
  type RetryDecision,
  type WorkGraph,
  type WorkUnit,
  type WorkUnitResult,
} from "./contracts.ts"
import { toExecutionSnapshot } from "./execution.ts"
import { buildWorkGraph, readyWorkUnits } from "./graph-builder.ts"
import { RetryTracker } from "./retry.ts"

/**
 * Coordinates one execution: it plans the graph, tracks results and retries,
 * gates on policy approval, and consolidates before declaring completion.
 * It never runs agents itself; a runtime adapter executes the ready units.
 */
export class Orchestrator {
  private readonly ports: OrchestrationPorts
  private readonly retries: RetryTracker
  private readonly results: WorkUnitResult[] = []
  private readonly running = new Set<string>()
  private graph: WorkGraph | undefined
  private approval: ApprovalCheck | undefined

  constructor(ports: OrchestrationPorts) {
    this.ports = ports
    this.retries = new RetryTracker(ports.retryPolicy)
  }

  plan(request: OrchestrationRequest): OrchestrationResult<WorkGraph> {
    const built = buildWorkGraph(request, this.ports)
    if (built.ok) {
      this.graph = built.value
      this.results.length = 0
      this.running.clear()
      this.approval = undefined
      this.retries.reset()
    }
    return built
  }

  currentGraph(): WorkGraph | undefined {
    return this.graph
  }

  /** Asks the policy port to authorize the execution (FR-013). */
  async authorize(operationId: string): Promise<OrchestrationResult<ApprovalCheck>> {
    if (!this.graph) {
      return orchestrationFailure("INVALID_ARGUMENT", "Plan a work graph before requesting approval.")
    }
    this.approval = undefined
    if (!this.ports.policy) {
      if (this.graph.requiresApproval) {
        return orchestrationFailure("APPROVAL_REQUIRED", "The graph requires approval but no policy port is configured.")
      }
      const decision = Object.freeze({ outcome: "allow" as const, reason: "No policy port is configured." })
      this.approval = Object.freeze({ allowed: true, approvalRequired: false, decision })
      return success(this.approval)
    }

    const checked = await checkExecutionApproval(this.ports.policy, this.graph, operationId)
    if (checked.ok) this.approval = checked.value
    return checked
  }

  isAuthorized(): boolean {
    return this.approval?.allowed === true
  }

  /** Units that can run now under the dependency graph. */
  ready(): readonly WorkUnit[] {
    if (!this.graph) return Object.freeze([])
    return readyWorkUnits(this.graph, this.completedIds(), this.running)
  }

  markRunning(unitId: string): OrchestrationResult<WorkUnit> {
    const unit = this.unit(unitId)
    if (!unit) return orchestrationFailure("NOT_FOUND", `Work unit '${unitId}' is not part of the current graph.`)
    this.running.add(unitId)
    return success(unit)
  }

  /**
   * Records a structured result. A failed result advances the retry ledger; the
   * returned decision says whether to retry or escalate. Multiple attempts for
   * the same unit are allowed and consolidated by latest attempt.
   */
  submit(result: WorkUnitResult): OrchestrationResult<RetryDecision | undefined> {
    if (!this.graph) {
      return orchestrationFailure("INVALID_ARGUMENT", "Plan a work graph before submitting results.")
    }
    if (!result || !isNonEmptyString(result.workUnitId)) {
      return orchestrationFailure("INVALID_ARGUMENT", "A result requires a work-unit ID.")
    }
    if (!(WORK_UNIT_OUTCOMES as readonly string[]).includes(result.outcome)) {
      return orchestrationFailure("INVALID_ARGUMENT", "A result requires a valid outcome.")
    }
    if (!this.graph.units.some((unit) => unit.id === result.workUnitId)) {
      return orchestrationFailure("NOT_FOUND", `Work unit '${result.workUnitId}' is not part of the current graph.`)
    }

    this.running.delete(result.workUnitId)
    this.results.push(result)

    if (result.outcome === "completed") {
      this.retries.recordSuccess(result.workUnitId)
      return success(undefined)
    }
    if (result.outcome === "failed") {
      const decision = this.retries.recordFailure(result.workUnitId, result.error)
      if (!decision.ok) return decision
      return success(decision.value)
    }
    return success(undefined)
  }

  /** Records a failure that did not produce a structured result. */
  recordFailure(unitId: string, reason?: string): OrchestrationResult<RetryDecision> {
    if (!this.unit(unitId)) {
      return orchestrationFailure("NOT_FOUND", `Work unit '${unitId}' is not part of the current graph.`)
    }
    this.running.delete(unitId)
    return this.retries.recordFailure(unitId, reason)
  }

  attempts(unitId: string): number {
    return this.retries.attempts(unitId)
  }

  consolidate(verifier?: DonePredicateVerifier): OrchestrationResult<ConsolidationReport> {
    if (!this.graph) {
      return orchestrationFailure("INVALID_ARGUMENT", "Plan a work graph before consolidating results.")
    }
    return consolidateWorkGraph(this.graph, this.results, verifier)
  }

  /** Declares completion only when every done predicate and evidence gate passes. */
  complete(verifier?: DonePredicateVerifier): OrchestrationResult<ConsolidationReport> {
    const report = this.consolidate(verifier)
    if (!report.ok) return report
    return evaluateCompletion(report.value)
  }

  snapshot(status: ExecutionStatus, executionId?: string): OrchestrationResult<ExecutionSnapshot> {
    if (!this.graph) {
      return orchestrationFailure("INVALID_ARGUMENT", "Plan a work graph before taking a snapshot.")
    }
    return toExecutionSnapshot(this.graph, {
      id: executionId ?? this.graph.id,
      status,
      workUnitStatuses: this.unitStatuses(),
    })
  }

  /** Persists the Execution State snapshot when a port is configured. */
  async save(status: ExecutionStatus, executionId?: string): Promise<OrchestrationResult<void>> {
    if (!this.ports.executionState) {
      return orchestrationFailure("INVALID_ARGUMENT", "No Execution State port is configured.")
    }
    const snapshot = this.snapshot(status, executionId)
    if (!snapshot.ok) return orchestrationFailure(snapshot.error.code, snapshot.error.message, snapshot.error.details)
    await this.ports.executionState.write(snapshot.value)
    return success(undefined)
  }

  private unit(unitId: string): WorkUnit | undefined {
    return this.graph?.units.find((unit) => unit.id === unitId)
  }

  private completedIds(): string[] {
    const latest = new Map<string, WorkUnitResult>()
    for (const result of this.results) latest.set(result.workUnitId, result)
    return [...latest.values()].filter((result) => result.outcome === "completed").map((result) => result.workUnitId)
  }

  private unitStatuses(): Readonly<Record<string, WorkUnitStatus>> {
    if (!this.graph) return Object.freeze({})
    const latest = new Map<string, WorkUnitResult>()
    for (const result of this.results) latest.set(result.workUnitId, result)
    const ready = new Set(this.ready().map((unit) => unit.id))

    const statuses: Record<string, WorkUnitStatus> = {}
    for (const wave of this.graph.waves) {
      for (const unitId of wave) {
        const result = latest.get(unitId)
        const dependencies = this.unit(unitId)?.dependencies ?? []
        if (result) statuses[unitId] = outcomeStatus(result.outcome)
        else if (this.running.has(unitId)) statuses[unitId] = "running"
        else if (ready.has(unitId)) statuses[unitId] = "ready"
        else if (dependencies.some((dependency) => ["failed", "cancelled", "blocked"].includes(statuses[dependency]))) {
          statuses[unitId] = "blocked"
        } else statuses[unitId] = "pending"
      }
    }
    return Object.freeze(statuses)
  }
}

function outcomeStatus(outcome: WorkUnitResult["outcome"]): WorkUnitStatus {
  switch (outcome) {
    case "completed":
      return "completed"
    case "failed":
      return "failed"
    case "blocked":
      return "blocked"
    case "cancelled":
      return "cancelled"
  }
}
