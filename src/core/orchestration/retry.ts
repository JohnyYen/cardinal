import { isNonEmptyString, success } from "../result.ts"
import {
  DEFAULT_MAX_ATTEMPTS,
  ESCALATION_STRATEGIES,
  orchestrationFailure,
  type EscalationStrategy,
  type OrchestrationResult,
  type RetryDecision,
  type RetryPolicy,
} from "./contracts.ts"

/**
 * Decides whether a failed attempt may be retried with the same mechanism or must
 * escalate. The initial cap is three attempts per problem (PRD §5.5).
 */
export function retryDecision(
  workUnitId: string,
  failedAttempts: number,
  policy: RetryPolicy = {},
): OrchestrationResult<RetryDecision> {
  if (!isNonEmptyString(workUnitId)) {
    return orchestrationFailure("INVALID_ARGUMENT", "A work-unit ID is required to evaluate a retry.")
  }
  if (!Number.isSafeInteger(failedAttempts) || failedAttempts < 1) {
    return orchestrationFailure("INVALID_ARGUMENT", "A retry decision requires at least one failed attempt.")
  }

  const maxAttempts = policy.maxAttempts ?? DEFAULT_MAX_ATTEMPTS
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1) {
    return orchestrationFailure("INVALID_ARGUMENT", "The retry cap must be a positive integer.")
  }
  const escalation = policy.escalation ?? "change-strategy"
  if (!(ESCALATION_STRATEGIES as readonly string[]).includes(escalation)) {
    return orchestrationFailure("INVALID_ARGUMENT", `Unknown escalation strategy '${String(escalation)}'.`)
  }

  if (failedAttempts >= maxAttempts) {
    return success(
      Object.freeze({
        workUnitId,
        attempt: failedAttempts,
        maxAttempts,
        action: "escalate" as const,
        escalation: escalation as EscalationStrategy,
        reason: `Attempt ${failedAttempts} of ${maxAttempts} failed; escalate with '${escalation}' instead of repeating the same mechanism.`,
      }),
    )
  }

  return success(
    Object.freeze({
      workUnitId,
      attempt: failedAttempts,
      maxAttempts,
      action: "retry" as const,
      reason: `Attempt ${failedAttempts} of ${maxAttempts} failed; retry with the same mechanism.`,
    }),
  )
}

/** Tracks failed attempts per problem and enforces the retry cap. */
export class RetryTracker {
  private readonly failureCounts = new Map<string, number>()
  private readonly policy: RetryPolicy

  constructor(policy: RetryPolicy = {}) {
    this.policy = Object.freeze({ ...policy })
  }

  recordFailure(workUnitId: string, _reason?: string): OrchestrationResult<RetryDecision> {
    if (!isNonEmptyString(workUnitId)) {
      return orchestrationFailure("INVALID_ARGUMENT", "A work-unit ID is required to record a failure.")
    }
    const attempt = (this.failureCounts.get(workUnitId) ?? 0) + 1
    this.failureCounts.set(workUnitId, attempt)
    return retryDecision(workUnitId, attempt, this.policy)
  }

  recordSuccess(workUnitId: string): void {
    this.failureCounts.delete(workUnitId)
  }

  attempts(workUnitId: string): number {
    return this.failureCounts.get(workUnitId) ?? 0
  }

  reset(workUnitId?: string): void {
    if (workUnitId === undefined) this.failureCounts.clear()
    else this.failureCounts.delete(workUnitId)
  }
}
