import type { ExecutionStatePort, ExecutionStatus, WorkUnitStatus } from "../execution/snapshot.ts"
import type { PolicyDecision, PolicyPort } from "../policy/policy.ts"
import type { Result } from "../result.ts"
import type { SkillRegistry } from "../skills/registry.ts"

export const DEFAULT_MAX_ATTEMPTS = 3

export const COMPLEXITY_LEVELS = ["low", "moderate", "high"] as const
export type Complexity = (typeof COMPLEXITY_LEVELS)[number]

export const AMBIGUITY_LEVELS = ["low", "moderate", "high"] as const
export type Ambiguity = (typeof AMBIGUITY_LEVELS)[number]

export const RISK_SEVERITIES = ["low", "medium", "high"] as const
export type RiskSeverity = (typeof RISK_SEVERITIES)[number]

export const HUMAN_INTERVENTIONS = ["none", "approval", "clarification"] as const
export type HumanIntervention = (typeof HUMAN_INTERVENTIONS)[number]

export interface OrchestrationRisk {
  readonly description: string
  readonly severity: RiskSeverity
  readonly reversible?: boolean
}

/**
 * A bounded, verifiable unit of orchestrated work (PRD §5.3).
 * `skills` records the capability Skills resolved through the shared SkillRegistry.
 */
export interface WorkUnit {
  readonly id: string
  readonly objective: string
  readonly context: readonly string[]
  readonly owner: string
  readonly dependencies: readonly string[]
  readonly inputs: readonly string[]
  readonly expectedResult: string
  readonly donePredicate: string
  readonly requiredEvidence: readonly string[]
  readonly constraints: readonly string[]
  readonly skills: readonly string[]
}

export interface WorkUnitInput extends Omit<WorkUnit, "skills"> {
  readonly skills?: readonly string[]
}

/** A decomposition proposal before an owner and Skills are resolved. */
export interface WorkUnitDraft {
  readonly id: string
  readonly objective: string
  readonly context?: readonly string[]
  readonly requiredCapabilities: readonly string[]
  readonly dependencies?: readonly string[]
  readonly inputs?: readonly string[]
  readonly expectedResult: string
  readonly donePredicate: string
  readonly requiredEvidence?: readonly string[]
  readonly constraints?: readonly string[]
  readonly intentTags?: readonly string[]
}

export interface AgentDescriptor {
  readonly id: string
  readonly capabilities: readonly string[]
  readonly contextTags?: readonly string[]
}

export interface AgentSelection {
  readonly agentId: string
  readonly matchedCapabilities: readonly string[]
  readonly matchedContext: readonly string[]
}

export interface GraphAnalysis {
  readonly goal: string
  readonly complexity: Complexity
  readonly ambiguity: Ambiguity
  readonly riskLevel: RiskSeverity
  readonly risks: readonly OrchestrationRisk[]
  readonly availableContext: readonly string[]
  readonly requiredCapabilities: readonly string[]
  readonly humanIntervention: HumanIntervention
  readonly minimalPlan: boolean
}

export interface WorkGraph {
  readonly id: string
  readonly profileId: string
  readonly goal: string
  readonly analysis: GraphAnalysis
  readonly units: readonly WorkUnit[]
  readonly waves: readonly (readonly string[])[]
  readonly maxParallelism: number
  readonly requiresApproval: boolean
}

export interface OrchestrationRequest {
  readonly id: string
  readonly goal: string
  readonly profileId?: string
  readonly context?: readonly string[]
  readonly constraints?: readonly string[]
  readonly intentTags?: readonly string[]
  readonly requestedCapabilities?: readonly string[]
  readonly complexity?: Complexity
  readonly ambiguity?: Ambiguity
  readonly risks?: readonly OrchestrationRisk[]
  readonly requiresHumanIntervention?: boolean
  readonly workUnits?: readonly WorkUnitDraft[]
}

export interface GraphBuildOptions {
  readonly agents: readonly AgentDescriptor[]
  readonly skills?: SkillRegistry
  readonly profileId?: string
}

export type OrchestrationErrorCode =
  | "INVALID_ARGUMENT"
  | "DUPLICATE_ID"
  | "NOT_FOUND"
  | "DEPENDENCY_NOT_FOUND"
  | "DEPENDENCY_CYCLE"
  | "AGENT_NOT_FOUND"
  | "APPROVAL_REQUIRED"
  | "APPROVAL_DENIED"
  | "EVIDENCE_MISSING"
  | "DONE_PREDICATE_UNSATISFIED"
  | "CONTRADICTION"
  | "INCOMPLETE_RESULTS"

export interface OrchestrationError {
  readonly code: OrchestrationErrorCode
  readonly message: string
  readonly details?: unknown
}

export type OrchestrationResult<T> = Result<T, OrchestrationError>

export function orchestrationFailure<T = never>(
  code: OrchestrationErrorCode,
  message: string,
  details?: unknown,
): OrchestrationResult<T> {
  return { ok: false, error: { code, message, ...(details === undefined ? {} : { details }) } }
}

export interface WorkUnitEvidence {
  readonly id: string
  readonly kind: string
  readonly reference?: string
  readonly description?: string
}

export interface ResultClaim {
  readonly key: string
  readonly value: string
}

export interface PredicateEvaluation {
  readonly satisfied: boolean
  readonly reason: string
}

export const WORK_UNIT_OUTCOMES = ["completed", "failed", "blocked", "cancelled"] as const
export type WorkUnitOutcome = (typeof WORK_UNIT_OUTCOMES)[number]

/** A structured result produced by the agent that owned a work unit. */
export interface WorkUnitResult {
  readonly workUnitId: string
  readonly agentId: string
  readonly outcome: WorkUnitOutcome
  readonly summary: string
  readonly attempt?: number
  readonly evidence?: readonly WorkUnitEvidence[]
  readonly claims?: readonly ResultClaim[]
  readonly donePredicate?: PredicateEvaluation
  readonly error?: string
}

export type DonePredicateVerifier = (unit: WorkUnit, result: WorkUnitResult) => PredicateEvaluation

export interface WorkUnitVerification {
  readonly verified: boolean
  readonly missingEvidence: readonly string[]
  readonly predicate: PredicateEvaluation
}

export interface Contradiction {
  readonly key: string
  readonly claims: readonly { readonly workUnitId: string; readonly value: string }[]
}

export type WorkUnitIssueKind =
  | "unknown-work-unit"
  | "missing-result"
  | "duplicate-attempt"
  | "failed"
  | "blocked"
  | "cancelled"
  | "empty-summary"
  | "missing-evidence"
  | "predicate-not-satisfied"

export interface WorkUnitIssue {
  readonly workUnitId: string
  readonly kind: WorkUnitIssueKind
  readonly detail?: string
  readonly missingEvidence?: readonly string[]
}

export interface ConsolidationReport {
  readonly complete: boolean
  readonly verified: readonly string[]
  readonly issues: readonly WorkUnitIssue[]
  readonly contradictions: readonly Contradiction[]
}

export const RETRY_ACTIONS = ["retry", "escalate"] as const
export type RetryAction = (typeof RETRY_ACTIONS)[number]

export const ESCALATION_STRATEGIES = ["change-strategy", "request-diagnosis"] as const
export type EscalationStrategy = (typeof ESCALATION_STRATEGIES)[number]

export interface RetryPolicy {
  readonly maxAttempts?: number
  readonly escalation?: EscalationStrategy
}

export interface RetryDecision {
  readonly workUnitId: string
  readonly attempt: number
  readonly maxAttempts: number
  readonly action: RetryAction
  readonly escalation?: EscalationStrategy
  readonly reason: string
}

export interface ApprovalCheck {
  readonly allowed: boolean
  readonly approvalRequired: boolean
  readonly decision: PolicyDecision
}

export interface OrchestrationPorts extends GraphBuildOptions {
  readonly policy?: PolicyPort
  readonly executionState?: ExecutionStatePort
  readonly retryPolicy?: RetryPolicy
}

export interface GraphSnapshotInput {
  readonly id: string
  readonly status: ExecutionStatus
  readonly workUnitStatuses?: Readonly<Record<string, WorkUnitStatus>>
}

export interface ExecutionProgress {
  readonly completed: readonly string[]
  readonly failed: readonly string[]
  readonly cancelled: readonly string[]
  readonly running: readonly string[]
  readonly blocked: readonly string[]
  readonly pending: readonly string[]
  readonly ready: readonly string[]
}
