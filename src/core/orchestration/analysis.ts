import { isNonEmptyString, isStringList, success } from "../result.ts"
import {
  AMBIGUITY_LEVELS,
  COMPLEXITY_LEVELS,
  RISK_SEVERITIES,
  orchestrationFailure,
  type AgentDescriptor,
  type AgentSelection,
  type Ambiguity,
  type Complexity,
  type GraphAnalysis,
  type HumanIntervention,
  type OrchestrationRequest,
  type OrchestrationResult,
  type OrchestrationRisk,
  type RiskSeverity,
} from "./contracts.ts"

const RISK_RANK: Readonly<Record<RiskSeverity, number>> = Object.freeze({ low: 0, medium: 1, high: 2 })

/**
 * Analyzes a request along the dimensions required by PRD §5.2: goal, complexity,
 * ambiguity, risks, available context, needed capabilities, and human intervention.
 */
export function analyzeRequest(request: OrchestrationRequest): OrchestrationResult<GraphAnalysis> {
  if (!request || !isNonEmptyString(request.id) || !isNonEmptyString(request.goal)) {
    return orchestrationFailure("INVALID_ARGUMENT", "An orchestration request requires an ID and a goal.")
  }
  if (
    (request.profileId !== undefined && !isNonEmptyString(request.profileId)) ||
    (request.context !== undefined && !isStringList(request.context)) ||
    (request.constraints !== undefined && !isStringList(request.constraints)) ||
    (request.intentTags !== undefined && !isStringList(request.intentTags)) ||
    (request.requestedCapabilities !== undefined && !isStringList(request.requestedCapabilities)) ||
    (request.requiresHumanIntervention !== undefined && typeof request.requiresHumanIntervention !== "boolean") ||
    (request.risks !== undefined && !Array.isArray(request.risks)) ||
    (request.workUnits !== undefined && !Array.isArray(request.workUnits))
  ) {
    return orchestrationFailure("INVALID_ARGUMENT", "The orchestration request contains an invalid field.")
  }
  if (request.complexity !== undefined && !isComplexity(request.complexity)) {
    return orchestrationFailure("INVALID_ARGUMENT", `Unknown complexity '${String(request.complexity)}'.`)
  }
  if (request.ambiguity !== undefined && !isAmbiguity(request.ambiguity)) {
    return orchestrationFailure("INVALID_ARGUMENT", `Unknown ambiguity '${String(request.ambiguity)}'.`)
  }

  const risks: OrchestrationRisk[] = []
  for (const risk of request.risks ?? []) {
    if (
      !risk ||
      !isNonEmptyString(risk.description) ||
      !isRiskSeverity(risk.severity) ||
      (risk.reversible !== undefined && typeof risk.reversible !== "boolean")
    ) {
      return orchestrationFailure("INVALID_ARGUMENT", "Each risk requires a description and a valid severity.")
    }
    risks.push(Object.freeze({ description: risk.description.trim(), severity: risk.severity, reversible: risk.reversible !== false }))
  }

  const complexity = request.complexity ?? inferComplexity(request)
  const ambiguity = request.ambiguity ?? "low"
  const riskLevel = risks.reduce<RiskSeverity>((level, risk) => (RISK_RANK[risk.severity] > RISK_RANK[level] ? risk.severity : level), "low")
  const humanIntervention = inferHumanIntervention(request, ambiguity, riskLevel, risks)
  const requiredCapabilities = uniqueStrings([
    ...(request.requestedCapabilities ?? []),
    ...(request.workUnits ?? []).flatMap((draft) =>
      Array.isArray(draft?.requiredCapabilities)
        ? draft.requiredCapabilities.filter((capability) => typeof capability === "string")
        : [],
    ),
  ])

  const analysis: GraphAnalysis = Object.freeze({
    goal: request.goal,
    complexity,
    ambiguity,
    riskLevel,
    risks: Object.freeze(risks),
    availableContext: Object.freeze([...(request.context ?? [])]),
    requiredCapabilities: Object.freeze(requiredCapabilities),
    humanIntervention,
    minimalPlan: inferredUnitCount(request, complexity, ambiguity) <= 1,
  })
  return success(analysis)
}

/**
 * Selects an agent by capability first and context second. Selection is
 * deterministic: context matches win, then the least over-qualified agent, then ID.
 */
export function selectAgent(
  requirements: { readonly requiredCapabilities: readonly string[]; readonly context?: readonly string[] },
  agents: readonly AgentDescriptor[],
): OrchestrationResult<AgentSelection> {
  if (
    !requirements ||
    !isStringList(requirements.requiredCapabilities) ||
    (requirements.context !== undefined && !isStringList(requirements.context))
  ) {
    return orchestrationFailure("INVALID_ARGUMENT", "Agent selection requires capability and context lists.")
  }
  const normalized = normalizeAgents(agents)
  if (!normalized.ok) return normalized

  const required = uniqueStrings(requirements.requiredCapabilities)
  const context = requirements.context ?? []
  const candidates = normalized.value.filter((agent) => required.every((capability) => agent.capabilities.includes(capability)))
  if (candidates.length === 0) {
    return orchestrationFailure(
      "AGENT_NOT_FOUND",
      required.length === 0 ? "No agent is available." : `No agent provides capabilities: ${required.join(", ")}.`,
    )
  }

  const ranked = candidates
    .map((agent) => ({ agent, matchedContext: context.filter((tag) => (agent.contextTags ?? []).includes(tag)) }))
    .sort(
      (left, right) =>
        right.matchedContext.length - left.matchedContext.length ||
        left.agent.capabilities.length - right.agent.capabilities.length ||
        left.agent.id.localeCompare(right.agent.id),
    )
  const best = ranked[0]
  return success(
    Object.freeze({
      agentId: best.agent.id,
      matchedCapabilities: Object.freeze(required),
      matchedContext: Object.freeze([...best.matchedContext]),
    }),
  )
}

export function normalizeAgents(agents: readonly AgentDescriptor[]): OrchestrationResult<readonly AgentDescriptor[]> {
  if (!Array.isArray(agents) || agents.length === 0) {
    return orchestrationFailure("INVALID_ARGUMENT", "At least one agent descriptor is required.")
  }

  const ids = new Set<string>()
  const normalized: AgentDescriptor[] = []
  for (const agent of agents) {
    if (
      !agent ||
      !isNonEmptyString(agent.id) ||
      !isStringList(agent.capabilities) ||
      (agent.contextTags !== undefined && !isStringList(agent.contextTags))
    ) {
      return orchestrationFailure("INVALID_ARGUMENT", "Each agent descriptor requires an ID, capabilities, and optional context tags.")
    }
    if (ids.has(agent.id)) return orchestrationFailure("DUPLICATE_ID", `Agent '${agent.id}' is duplicated.`)
    ids.add(agent.id)
    normalized.push(
      Object.freeze({
        id: agent.id,
        capabilities: Object.freeze([...agent.capabilities]),
        ...(agent.contextTags ? { contextTags: Object.freeze([...agent.contextTags]) } : {}),
      }),
    )
  }
  return success(Object.freeze(normalized))
}

export function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values)]
}

function inferComplexity(request: OrchestrationRequest): Complexity {
  if (request.workUnits) {
    if (request.workUnits.length <= 1) return "low"
    if (request.workUnits.length <= 3) return "moderate"
    return "high"
  }
  return "low"
}

function inferredUnitCount(request: OrchestrationRequest, complexity: Complexity, ambiguity: Ambiguity): number {
  if (request.workUnits) return request.workUnits.length
  const clarification = ambiguity === "high" ? 1 : 0
  const decomposition = complexity === "low" ? 1 : complexity === "moderate" ? 2 : 5
  return clarification + decomposition
}

function inferHumanIntervention(
  request: OrchestrationRequest,
  ambiguity: Ambiguity,
  riskLevel: RiskSeverity,
  risks: readonly OrchestrationRisk[],
): HumanIntervention {
  if (request.requiresHumanIntervention === true) return "approval"
  if (ambiguity === "high") return "clarification"
  if (riskLevel === "high" || risks.some((risk) => risk.reversible === false)) return "approval"
  return "none"
}

function isComplexity(value: unknown): value is Complexity {
  return (COMPLEXITY_LEVELS as readonly unknown[]).includes(value)
}

function isAmbiguity(value: unknown): value is Ambiguity {
  return (AMBIGUITY_LEVELS as readonly unknown[]).includes(value)
}

function isRiskSeverity(value: unknown): value is RiskSeverity {
  return (RISK_SEVERITIES as readonly unknown[]).includes(value)
}
