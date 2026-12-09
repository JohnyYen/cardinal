export type PolicyOutcome = "allow" | "deny" | "approval_required"

export interface PolicyRequest {
  readonly operationId: string
  readonly action: string
  readonly resource: string
  readonly context?: Readonly<Record<string, unknown>>
}

export interface PolicyDecision {
  readonly outcome: PolicyOutcome
  readonly reason: string
  readonly policyId?: string
}

export interface PolicyPort {
  evaluate(request: PolicyRequest): Promise<PolicyDecision>
}
