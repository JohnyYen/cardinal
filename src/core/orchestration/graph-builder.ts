import { isNonEmptyString, isStringList, success } from "../result.ts"
import { analyzeRequest, normalizeAgents, selectAgent, uniqueStrings } from "./analysis.ts"
import { createWorkUnit } from "./work-unit.ts"
import {
  orchestrationFailure,
  type GraphBuildOptions,
  type OrchestrationRequest,
  type OrchestrationResult,
  type WorkGraph,
  type WorkUnit,
  type WorkUnitDraft,
} from "./contracts.ts"

/** Builds a dynamic work graph from a request (FR-007, FR-008, FR-010). */
export function buildWorkGraph(request: OrchestrationRequest, options: GraphBuildOptions): OrchestrationResult<WorkGraph> {
  const analyzed = analyzeRequest(request)
  if (!analyzed.ok) return analyzed
  const analysis = analyzed.value

  const agents = normalizeAgents(options?.agents)
  if (!agents.ok) return agents

  const profileId = options.profileId ?? request.profileId ?? "engineering"
  if (!isNonEmptyString(profileId)) {
    return orchestrationFailure("INVALID_ARGUMENT", "A profile ID is required to resolve Skills.")
  }

  const drafts = normalizeDrafts(request.workUnits ?? deriveDrafts(request, analysis))
  if (!drafts.ok) return drafts

  const units: WorkUnit[] = []
  for (const draft of drafts.value) {
    const context = uniqueStrings([...(request.context ?? []), ...(draft.context ?? [])])
    const constraints = uniqueStrings([...(request.constraints ?? []), ...(draft.constraints ?? [])])
    const selection = selectAgent({ requiredCapabilities: draft.requiredCapabilities, context }, agents.value)
    if (!selection.ok) return selection

    const skills = resolveUnitSkills(draft, request, options.skills, profileId)
    if (!skills.ok) return skills

    const unit = createWorkUnit({
      id: draft.id,
      objective: draft.objective,
      context,
      owner: selection.value.agentId,
      dependencies: draft.dependencies ?? [],
      inputs: draft.inputs ?? draft.dependencies ?? [],
      expectedResult: draft.expectedResult,
      donePredicate: draft.donePredicate,
      requiredEvidence: draft.requiredEvidence ?? [],
      constraints,
      skills: skills.value,
    })
    if (!unit.ok) return unit
    units.push(unit.value)
  }

  const waves = executionWaves(units)
  if (!waves.ok) return waves

  const graph: WorkGraph = Object.freeze({
    id: request.id,
    profileId,
    goal: request.goal,
    analysis,
    units: Object.freeze(units),
    waves: waves.value,
    maxParallelism: waves.value.reduce((max, wave) => Math.max(max, wave.length), 0),
    requiresApproval: analysis.humanIntervention !== "none",
  })
  return success(graph)
}

/** Groups units into dependency waves; units in one wave may run in parallel. */
export function executionWaves(units: readonly WorkUnit[]): OrchestrationResult<readonly (readonly string[])[]> {
  if (!Array.isArray(units) || units.length === 0) {
    return orchestrationFailure("INVALID_ARGUMENT", "At least one work unit is required to build execution waves.")
  }

  const ids = new Set<string>()
  for (const unit of units) {
    if (!unit || !isNonEmptyString(unit.id)) {
      return orchestrationFailure("INVALID_ARGUMENT", "Every work unit requires an ID.")
    }
    if (ids.has(unit.id)) return orchestrationFailure("DUPLICATE_ID", `Work unit '${unit.id}' is duplicated.`)
    ids.add(unit.id)
  }

  for (const unit of units) {
    for (const dependency of unit.dependencies) {
      if (dependency === unit.id) {
        return orchestrationFailure("DEPENDENCY_CYCLE", `Work unit '${unit.id}' depends on itself.`)
      }
      if (!ids.has(dependency)) {
        return orchestrationFailure("DEPENDENCY_NOT_FOUND", `Work unit '${unit.id}' depends on unknown '${dependency}'.`)
      }
    }
  }

  const remaining = new Set(ids)
  const waves: string[][] = []
  while (remaining.size > 0) {
    const wave = units.filter((unit) => remaining.has(unit.id) && unit.dependencies.every((dependency) => !remaining.has(dependency)))
    if (wave.length === 0) {
      return orchestrationFailure("DEPENDENCY_CYCLE", "Work-unit dependencies contain a cycle.")
    }
    waves.push(wave.map((unit) => unit.id))
    for (const unit of wave) remaining.delete(unit.id)
  }

  return success(Object.freeze(waves.map((wave) => Object.freeze(wave))))
}

/** Units whose dependencies are complete and that are not already done or active. */
export function readyWorkUnits(
  graph: WorkGraph,
  completed: Iterable<string>,
  active: Iterable<string> = [],
): readonly WorkUnit[] {
  if (!graph || !Array.isArray(graph.units)) return Object.freeze([])
  const done = new Set(completed)
  const running = new Set(active)
  return Object.freeze(
    graph.units.filter(
      (unit) => !done.has(unit.id) && !running.has(unit.id) && unit.dependencies.every((dependency) => done.has(dependency)),
    ),
  )
}

function deriveDrafts(request: OrchestrationRequest, analysis: WorkGraph["analysis"]): readonly WorkUnitDraft[] {
  const context = analysis.availableContext
  const constraints = [...(request.constraints ?? [])]
  const requestTags = [...(request.intentTags ?? [])]
  const drafts: WorkUnitDraft[] = []
  let gate: string | undefined

  if (analysis.ambiguity === "high") {
    drafts.push({
      id: "clarify",
      objective: `Clarify scope and open questions for: ${request.goal}`,
      context,
      requiredCapabilities: ["discovery"],
      expectedResult: "Blocking questions answered or explicit assumptions agreed.",
      donePredicate: "Every blocking question has an answer or an explicit, recorded assumption.",
      requiredEvidence: ["clarification-notes"],
      constraints,
      intentTags: uniqueStrings(["ambiguous-request", "interrogate", ...requestTags]),
    })
    gate = "clarify"
  }

  if (analysis.complexity === "low") {
    drafts.push({
      id: "deliver",
      objective: request.goal,
      context,
      requiredCapabilities: request.requestedCapabilities ?? [],
      dependencies: gate ? [gate] : [],
      expectedResult: "The requested goal is satisfied with verifiable output.",
      donePredicate: "The requested behavior is verified against its acceptance criteria.",
      requiredEvidence: ["verification-report"],
      constraints,
      intentTags: uniqueStrings(requestTags),
    })
  } else if (analysis.complexity === "moderate") {
    drafts.push({
      id: "implement",
      objective: `Implement: ${request.goal}`,
      context,
      requiredCapabilities: uniqueStrings(["implementation", ...(request.requestedCapabilities ?? [])]),
      dependencies: gate ? [gate] : [],
      expectedResult: "A working change that addresses the goal.",
      donePredicate: "The change is implemented and the project's checks pass.",
      requiredEvidence: ["implementation-summary", "test-results"],
      constraints,
      intentTags: uniqueStrings(["implementation", "tdd", ...requestTags]),
    })
    drafts.push({
      id: "verify",
      objective: `Verify: ${request.goal}`,
      context,
      requiredCapabilities: ["verification"],
      dependencies: ["implement"],
      expectedResult: "Independent verification of the implemented change.",
      donePredicate: "Acceptance criteria are verified and all required evidence is present.",
      requiredEvidence: ["verification-report"],
      constraints,
      intentTags: uniqueStrings(["verification", "evidence", ...requestTags]),
    })
  } else {
    drafts.push({
      id: "discover",
      objective: `Discover the problem space for: ${request.goal}`,
      context,
      requiredCapabilities: ["discovery"],
      dependencies: gate ? [gate] : [],
      expectedResult: "Problem, constraints, and relevant context understood.",
      donePredicate: "The problem and its constraints are documented with references.",
      requiredEvidence: ["findings"],
      constraints,
      intentTags: uniqueStrings(["problem-discovery", ...requestTags]),
    })
    drafts.push({
      id: "research",
      objective: `Research existing behavior and prior art for: ${request.goal}`,
      context,
      requiredCapabilities: ["research"],
      dependencies: ["discover"],
      expectedResult: "Relevant prior art, existing behavior, and risks collected.",
      donePredicate: "Research notes answer the open technical questions.",
      requiredEvidence: ["research-notes"],
      constraints,
      intentTags: uniqueStrings(["research", "how", "ketchup", ...requestTags]),
    })
    drafts.push({
      id: "design",
      objective: `Design the solution for: ${request.goal}`,
      context,
      requiredCapabilities: ["design"],
      dependencies: ["discover"],
      expectedResult: "A technically justified design with alternatives considered.",
      donePredicate: "The design decision and its tradeoffs are documented.",
      requiredEvidence: ["design-decision"],
      constraints,
      intentTags: uniqueStrings(["technical-design", "architect", ...requestTags]),
    })
    drafts.push({
      id: "implement",
      objective: `Implement: ${request.goal}`,
      context,
      requiredCapabilities: uniqueStrings(["implementation", ...(request.requestedCapabilities ?? [])]),
      dependencies: ["research", "design"],
      expectedResult: "A working change that addresses the goal.",
      donePredicate: "The change is implemented and the project's checks pass.",
      requiredEvidence: ["implementation-summary", "test-results"],
      constraints,
      intentTags: uniqueStrings(["implementation", "tdd", ...requestTags]),
    })
    drafts.push({
      id: "verify",
      objective: `Verify: ${request.goal}`,
      context,
      requiredCapabilities: ["verification"],
      dependencies: ["implement"],
      expectedResult: "Independent verification of the implemented change.",
      donePredicate: "Acceptance criteria are verified and all required evidence is present.",
      requiredEvidence: ["verification-report"],
      constraints,
      intentTags: uniqueStrings(["verification", "evidence", ...requestTags]),
    })
  }

  return drafts.map((draft) => ({ ...draft, inputs: draft.inputs ?? [...(draft.dependencies ?? [])] }))
}

function resolveUnitSkills(
  draft: WorkUnitDraft,
  request: OrchestrationRequest,
  skills: GraphBuildOptions["skills"],
  profileId: string,
): OrchestrationResult<readonly string[]> {
  if (!skills) return success(Object.freeze([]))
  const intentTags = uniqueStrings([...(draft.intentTags ?? []), ...(request.intentTags ?? [])])
  if (intentTags.length === 0) return success(Object.freeze([]))

  const resolved = skills.resolve({ profileId, intentTags })
  if (!resolved.ok) {
    const code =
      resolved.error.code === "DEPENDENCY_CYCLE" || resolved.error.code === "DEPENDENCY_NOT_FOUND"
        ? resolved.error.code
        : "INVALID_ARGUMENT"
    return orchestrationFailure(code, resolved.error.message)
  }
  return success(Object.freeze(resolved.value.map((skill) => skill.id)))
}

function normalizeDrafts(drafts: readonly WorkUnitDraft[]): OrchestrationResult<readonly WorkUnitDraft[]> {
  if (!Array.isArray(drafts) || drafts.length === 0) {
    return orchestrationFailure("INVALID_ARGUMENT", "An orchestration graph requires at least one work unit.")
  }

  const ids = new Set<string>()
  for (const draft of drafts) {
    if (
      !draft ||
      !isNonEmptyString(draft.id) ||
      !isNonEmptyString(draft.objective) ||
      !isStringList(draft.requiredCapabilities) ||
      !isNonEmptyString(draft.expectedResult) ||
      !isNonEmptyString(draft.donePredicate) ||
      (draft.context !== undefined && !isStringList(draft.context)) ||
      (draft.dependencies !== undefined && !isStringList(draft.dependencies)) ||
      (draft.inputs !== undefined && !isStringList(draft.inputs)) ||
      (draft.requiredEvidence !== undefined && !isStringList(draft.requiredEvidence)) ||
      (draft.constraints !== undefined && !isStringList(draft.constraints)) ||
      (draft.intentTags !== undefined && !isStringList(draft.intentTags))
    ) {
      return orchestrationFailure(
        "INVALID_ARGUMENT",
        "Each work-unit draft requires an ID, objective, capabilities, expected result, done predicate, and valid lists.",
      )
    }
    if (ids.has(draft.id)) return orchestrationFailure("DUPLICATE_ID", `Work-unit draft '${draft.id}' is duplicated.`)
    ids.add(draft.id)
  }

  for (const draft of drafts) {
    for (const dependency of draft.dependencies ?? []) {
      if (dependency === draft.id) {
        return orchestrationFailure("DEPENDENCY_CYCLE", `Work-unit draft '${draft.id}' depends on itself.`)
      }
      if (!ids.has(dependency)) {
        return orchestrationFailure("DEPENDENCY_NOT_FOUND", `Work-unit draft '${draft.id}' depends on unknown '${dependency}'.`)
      }
    }
  }

  return success(Object.freeze([...drafts]))
}
