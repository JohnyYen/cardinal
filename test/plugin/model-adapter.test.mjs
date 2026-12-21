import assert from "node:assert/strict"
import test from "node:test"
import { planOpenCodeModels, toOpenCodeModelReference } from "../../src/adapters/opencode/model-adapter.ts"

test("maps interpretation to the /cardinal command and execution to the cardinal agent", () => {
  const plan = planOpenCodeModels({
    interpretation: { id: "fast-model", providerId: "provider-a" },
    execution: { id: "strong-model", providerId: "provider-b", capabilities: ["code-generation"] },
  })

  assert.equal(plan.commandModel, "provider-a/fast-model")
  assert.equal(plan.agentModel, "provider-b/strong-model")
  assert.equal(plan.report.unresolved.length, 0)
  assert.match(plan.summary, /interpretation=provider-a\/fast-model/)
  assert.match(plan.summary, /execution=provider-b\/strong-model/)
})

test("preserves runtime behavior when no models are configured", () => {
  const plan = planOpenCodeModels()

  assert.equal(plan.agentModel, undefined)
  assert.equal(plan.commandModel, undefined)
  assert.deepEqual(plan.report.resolved, [])
  assert.deepEqual(plan.report.unresolved, [])
  assert.match(plan.summary, /No models are configured/)
})

test("registers a model shared by both needs once and resolves both", () => {
  const plan = planOpenCodeModels({
    interpretation: { id: "shared", providerId: "provider-a" },
    execution: { id: "shared", providerId: "provider-a" },
  })

  assert.equal(plan.agentModel, "provider-a/shared")
  assert.equal(plan.commandModel, "provider-a/shared")
  assert.equal(plan.report.unresolved.length, 0)
})

test("reports conflicting providers as unresolved instead of guessing", () => {
  const plan = planOpenCodeModels({
    interpretation: { id: "same", providerId: "provider-a" },
    execution: { id: "same", providerId: "provider-b" },
  })

  assert.equal(plan.agentModel, undefined)
  assert.equal(plan.commandModel, undefined)
  assert.deepEqual(
    plan.report.unresolved.map((gap) => gap.need),
    ["interpretation", "execution"],
  )
  assert.match(plan.summary, /conflicting providers/)
})

test("reports an invalid entry without discarding the valid need", () => {
  const plan = planOpenCodeModels({
    interpretation: { id: "", providerId: "provider-a" },
    execution: { id: "executor", providerId: "provider-b" },
  })

  assert.equal(plan.commandModel, undefined)
  assert.equal(plan.agentModel, "provider-b/executor")
  assert.equal(plan.report.unresolved[0].need, "interpretation")
  assert.equal(plan.report.unresolved[0].code, "INVALID_ARGUMENT")
})

test("reports invalid capabilities for one need without discarding the other", () => {
  const plan = planOpenCodeModels({
    interpretation: { id: "interpreter", providerId: "provider-a", capabilities: ["reasoning"] },
    execution: { id: "executor", providerId: "provider-a", capabilities: [""] },
  })

  assert.equal(plan.commandModel, "provider-a/interpreter")
  assert.equal(plan.agentModel, undefined)
  assert.equal(plan.report.unresolved[0].need, "execution")
  assert.equal(plan.report.unresolved[0].code, "INVALID_ARGUMENT")
})

test("formats a resolved model as an OpenCode provider/model reference", () => {
  const model = { id: "model-id", providerId: "provider-a", taskTypes: ["execution"], capabilities: [] }

  assert.equal(toOpenCodeModelReference(model), "provider-a/model-id")
})

test("treats a malformed runtime entry as unresolved instead of throwing", () => {
  const plan = planOpenCodeModels({
    interpretation: null,
    execution: { id: "executor", providerId: "provider-b" },
  })

  assert.equal(plan.commandModel, undefined)
  assert.equal(plan.agentModel, "provider-b/executor")
  assert.equal(plan.report.unresolved[0].need, "interpretation")
  assert.equal(plan.report.unresolved[0].code, "INVALID_ARGUMENT")
})
