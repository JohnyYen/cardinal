import assert from "node:assert/strict"
import test from "node:test"
import { buildWorkGraph, executionWaves, readyWorkUnits } from "../../src/core/orchestration/graph-builder.ts"
import { SkillRegistry } from "../../src/core/skills/registry.ts"

const agent = (id, capabilities, contextTags = []) => ({ id, capabilities, contextTags })

const engineeringAgents = [
  agent("discovery-agent", ["discovery"], ["codebase"]),
  agent("research-agent", ["research"], ["codebase"]),
  agent("design-agent", ["design"], ["typescript"]),
  agent("implementation-agent", ["implementation"], ["typescript"]),
  agent("verification-agent", ["verification"], ["tests"]),
]

const draft = (id, extra = {}) => ({
  id,
  objective: `Complete ${id}`,
  requiredCapabilities: [],
  expectedResult: `${id} result`,
  donePredicate: `${id} is verified`,
  ...extra,
})

test("builds a single work unit when one unit can solve the request reliably", () => {
  const result = buildWorkGraph(
    { id: "request-1", goal: "Fix a typo", complexity: "low" },
    { agents: [agent("generalist", [])] },
  )

  assert.equal(result.ok, true)
  assert.equal(result.value.units.length, 1)
  assert.equal(result.value.units[0].id, "deliver")
  assert.equal(result.value.units[0].owner, "generalist")
  assert.deepEqual(result.value.waves, [["deliver"]])
  assert.equal(result.value.maxParallelism, 1)
  assert.equal(result.value.analysis.minimalPlan, true)
})

test("derives dependency waves for a complex request with selective parallelism", () => {
  const result = buildWorkGraph(
    { id: "request-2", goal: "Add a feature", complexity: "high" },
    { agents: engineeringAgents },
  )

  assert.equal(result.ok, true)
  const graph = result.value
  assert.deepEqual(
    graph.units.map((unit) => unit.id),
    ["discover", "research", "design", "implement", "verify"],
  )
  assert.deepEqual(graph.waves, [["discover"], ["research", "design"], ["implement"], ["verify"]])
  assert.equal(graph.maxParallelism, 2)
  assert.equal(graph.analysis.minimalPlan, false)

  assert.deepEqual(readyWorkUnits(graph, []).map((unit) => unit.id), ["discover"])
  assert.deepEqual(readyWorkUnits(graph, ["discover"]).map((unit) => unit.id), ["research", "design"])
  assert.deepEqual(readyWorkUnits(graph, ["discover", "research"], ["design"]).map((unit) => unit.id), [])
})

test("honors explicit work-unit drafts and their dependencies", () => {
  const result = buildWorkGraph(
    {
      id: "request-3",
      goal: "Ship a slice",
      workUnits: [
        draft("a"),
        draft("b", { dependencies: ["a"] }),
        draft("c", { dependencies: ["a", "b"] }),
      ],
    },
    { agents: [agent("worker", [])] },
  )

  assert.equal(result.ok, true)
  assert.deepEqual(result.value.waves, [["a"], ["b"], ["c"]])
  assert.deepEqual(result.value.units[2].inputs, ["a", "b"])
})

test("rejects cyclic, unknown, and duplicate work-unit dependencies", () => {
  const options = { agents: [agent("worker", [])] }
  const cyclic = buildWorkGraph(
    { id: "request-4", goal: "Cycle", workUnits: [draft("a", { dependencies: ["b"] }), draft("b", { dependencies: ["a"] })] },
    options,
  )
  const unknown = buildWorkGraph(
    { id: "request-5", goal: "Unknown", workUnits: [draft("a", { dependencies: ["missing"] })] },
    options,
  )
  const duplicate = buildWorkGraph(
    { id: "request-6", goal: "Duplicate", workUnits: [draft("a"), draft("a")] },
    options,
  )

  assert.equal(cyclic.ok, false)
  assert.equal(cyclic.error.code, "DEPENDENCY_CYCLE")
  assert.equal(unknown.ok, false)
  assert.equal(unknown.error.code, "DEPENDENCY_NOT_FOUND")
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, "DUPLICATE_ID")
})

test("resolves unit Skills through the shared SkillRegistry", () => {
  const skills = new SkillRegistry()
  skills.register({ id: "how", profileId: "engineering", intentTags: ["code-flow"], dependencies: [] })
  skills.register({ id: "blast-radius", profileId: "engineering", intentTags: ["change-impact"], dependencies: ["how"] })

  const result = buildWorkGraph(
    { id: "request-7", goal: "Assess a change", complexity: "low", intentTags: ["change-impact"] },
    { agents: [agent("generalist", [])], skills },
  )

  assert.equal(result.ok, true)
  assert.deepEqual(result.value.units[0].skills, ["how", "blast-radius"])
})

test("surfaces Skill dependency cycles instead of duplicating resolution logic", () => {
  const skills = new SkillRegistry()
  skills.register({ id: "first", profileId: "engineering", intentTags: ["choose"], dependencies: ["second"] })
  skills.register({ id: "second", profileId: "engineering", intentTags: ["never"], dependencies: ["first"] })

  const result = buildWorkGraph(
    { id: "request-8", goal: "Cycle", complexity: "low", intentTags: ["choose"] },
    { agents: [agent("generalist", [])], skills },
  )

  assert.equal(result.ok, false)
  assert.equal(result.error.code, "DEPENDENCY_CYCLE")
})

test("adds a clarification unit before delivery when ambiguity is high", () => {
  const result = buildWorkGraph(
    { id: "request-9", goal: "Do something unclear", complexity: "low", ambiguity: "high" },
    { agents: engineeringAgents },
  )

  assert.equal(result.ok, true)
  assert.deepEqual(result.value.units.map((unit) => unit.id), ["clarify", "deliver"])
  assert.deepEqual(result.value.units[1].dependencies, ["clarify"])
  assert.equal(result.value.analysis.humanIntervention, "clarification")
  assert.equal(result.value.requiresApproval, true)
})

test("requires approval for irreversible or high-severity risks", () => {
  const result = buildWorkGraph(
    {
      id: "request-10",
      goal: "Delete production data",
      complexity: "low",
      risks: [{ description: "Irreversible data loss", severity: "high", reversible: false }],
    },
    { agents: [agent("generalist", [])] },
  )

  assert.equal(result.ok, true)
  assert.equal(result.value.analysis.riskLevel, "high")
  assert.equal(result.value.analysis.humanIntervention, "approval")
  assert.equal(result.value.requiresApproval, true)
})

test("rejects invalid requests and an empty agent catalog", () => {
  const missingGoal = buildWorkGraph({ id: "request-11" }, { agents: [agent("worker", [])] })
  const badComplexity = buildWorkGraph(
    { id: "request-12", goal: "Goal", complexity: "enormous" },
    { agents: [agent("worker", [])] },
  )
  const noAgents = buildWorkGraph({ id: "request-13", goal: "Goal" }, { agents: [] })

  assert.equal(missingGoal.ok, false)
  assert.equal(missingGoal.error.code, "INVALID_ARGUMENT")
  assert.equal(badComplexity.ok, false)
  assert.equal(badComplexity.error.code, "INVALID_ARGUMENT")
  assert.equal(noAgents.ok, false)
  assert.equal(noAgents.error.code, "INVALID_ARGUMENT")
})

test("rejects empty unit lists in the wave computation", () => {
  const waves = executionWaves([])

  assert.equal(waves.ok, false)
  assert.equal(waves.error.code, "INVALID_ARGUMENT")
})
