import assert from "node:assert/strict"
import test from "node:test"
import { ModelRegistry } from "../../src/core/model/registry.ts"
import { MODEL_TASK_NEEDS, ModelSelector, selectedModel } from "../../src/core/model/selection.ts"

const model = (id, taskTypes, capabilities = []) => ({
  id,
  providerId: "provider-a",
  taskTypes,
  capabilities,
})

test("resolves interpretation and execution needs to independent models", () => {
  const registry = new ModelRegistry()
  registry.register(model("interpreter", ["interpretation"], ["reasoning"]))
  registry.register(model("executor", ["execution"], ["code-generation"]))
  const selector = new ModelSelector(registry)

  const report = selector.selectAll(MODEL_TASK_NEEDS.map((need) => ({ need })))

  assert.deepEqual(report.unresolved, [])
  assert.equal(selectedModel(report, "interpretation").id, "interpreter")
  assert.equal(selectedModel(report, "execution").id, "executor")
})

test("resolves both needs to the same model when it declares both task types", () => {
  const registry = new ModelRegistry()
  registry.register(model("shared", ["interpretation", "execution"], ["reasoning"]))
  const selector = new ModelSelector(registry)

  const report = selector.selectAll(MODEL_TASK_NEEDS.map((need) => ({ need })))

  assert.deepEqual(report.unresolved, [])
  assert.equal(selectedModel(report, "interpretation").id, "shared")
  assert.equal(selectedModel(report, "execution").id, "shared")
})

test("reports every unconfigured need as unresolved instead of throwing", () => {
  const report = new ModelSelector(new ModelRegistry()).selectAll(
    MODEL_TASK_NEEDS.map((need) => ({ need })),
  )

  assert.deepEqual(report.resolved, [])
  assert.deepEqual(
    report.unresolved.map((gap) => gap.need),
    ["interpretation", "execution"],
  )
  assert.ok(report.unresolved.every((gap) => gap.code === "MODEL_NOT_FOUND"))
})

test("passes required capabilities and an explicit preference to registry resolution", () => {
  const registry = new ModelRegistry()
  registry.register(model("plain", ["review"], ["reasoning"]))
  registry.register(model("structured", ["review"], ["reasoning", "structured-output"]))
  const selector = new ModelSelector(registry)

  const preferred = selector.select({ need: "review", preferredModelId: "plain" })
  const capable = selector.select({ need: "review", requiredCapabilities: ["structured-output"] })
  const missing = selector.select({ need: "review", requiredCapabilities: ["vision"] })

  assert.equal(preferred.ok, true)
  assert.equal(preferred.value.id, "plain")
  assert.equal(capable.ok, true)
  assert.equal(capable.value.id, "structured")
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, "MODEL_NOT_FOUND")
})

test("rejects a selection request without a task need", () => {
  const selector = new ModelSelector(new ModelRegistry())

  const result = selector.select({ need: "" })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, "INVALID_ARGUMENT")
})
