import type { PolicyDecision, PolicyPort, PolicyRequest } from "../policy/policy.ts"
import { isNonEmptyString, success } from "../result.ts"
import {
  orchestrationFailure,
  type ApprovalCheck,
  type OrchestrationResult,
  type WorkGraph,
  type WorkUnit,
} from "./contracts.ts"

/**
 * Evaluates the policy for starting a whole execution. `approval_required` is a
 * successful, non-allowing outcome: the caller pauses and asks the human.
 */
export async function checkExecutionApproval(
  policy: PolicyPort,
  graph: WorkGraph,
  operationId: string,
): Promise<OrchestrationResult<ApprovalCheck>> {
  if (!isPolicy(policy)) {
    return orchestrationFailure("INVALID_ARGUMENT", "A policy port with an evaluate operation is required.")
  }
  if (!graph || !isNonEmptyString(graph.id) || !Array.isArray(graph.units) || !graph.analysis) {
    return orchestrationFailure("INVALID_ARGUMENT", "A planned work graph is required for approval.")
  }

  return evaluatePolicy(policy, {
    operationId,
    action: "orchestration.execute",
    resource: graph.id,
    context: {
      goal: graph.goal,
      profileId: graph.profileId,
      requiresApproval: graph.requiresApproval,
      humanIntervention: graph.analysis.humanIntervention,
      complexity: graph.analysis.complexity,
      ambiguity: graph.analysis.ambiguity,
      riskLevel: graph.analysis.riskLevel,
      risks: graph.analysis.risks.map((risk) => risk.description),
      units: graph.units.map((unit) => unit.id),
    },
  })
}

/** Evaluates the policy before dispatching one work unit. */
export async function checkWorkUnitApproval(
  policy: PolicyPort,
  graph: WorkGraph,
  unit: WorkUnit,
  operationId: string,
): Promise<OrchestrationResult<ApprovalCheck>> {
  if (!isPolicy(policy)) {
    return orchestrationFailure("INVALID_ARGUMENT", "A policy port with an evaluate operation is required.")
  }
  if (!graph || !isNonEmptyString(graph.id) || !graph.analysis) {
    return orchestrationFailure("INVALID_ARGUMENT", "A planned work graph is required for approval.")
  }
  if (!unit || !isNonEmptyString(unit.id)) {
    return orchestrationFailure("INVALID_ARGUMENT", "A work unit is required for approval.")
  }

  return evaluatePolicy(policy, {
    operationId,
    action: "orchestration.work-unit",
    resource: unit.id,
    context: {
      graphId: graph.id,
      goal: graph.goal,
      objective: unit.objective,
      owner: unit.owner,
      dependencies: unit.dependencies,
      constraints: unit.constraints,
      requiredEvidence: unit.requiredEvidence,
      riskLevel: graph.analysis.riskLevel,
      humanIntervention: graph.analysis.humanIntervention,
    },
  })
}

async function evaluatePolicy(policy: PolicyPort, request: PolicyRequest): Promise<OrchestrationResult<ApprovalCheck>> {
  if (!isNonEmptyString(request.operationId)) {
    return orchestrationFailure("INVALID_ARGUMENT", "An approval request requires an operation ID.")
  }

  const decision = await policy.evaluate(request)
  if (
    !decision ||
    !["allow", "deny", "approval_required"].includes(decision.outcome) ||
    typeof decision.reason !== "string"
  ) {
    return orchestrationFailure("INVALID_ARGUMENT", "The policy returned an invalid decision.")
  }

  const frozen: PolicyDecision = Object.freeze({ ...decision })
  if (frozen.outcome === "deny") {
    return orchestrationFailure("APPROVAL_DENIED", frozen.reason)
  }

  return success(
    Object.freeze({
      allowed: frozen.outcome === "allow",
      approvalRequired: frozen.outcome === "approval_required",
      decision: frozen,
    }),
  )
}

function isPolicy(policy: PolicyPort | undefined): policy is PolicyPort {
  return !!policy && typeof policy.evaluate === "function"
}
