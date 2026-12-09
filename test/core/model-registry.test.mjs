import assert from "node:assert/strict"
import test from "node:test"
import { ModelRegistry } from "../../src/core/model/registry.ts"

const model = (id, taskTypes, capabilities) => ({
  id,
  providerId: "provider-a",
  taskTypes,
  capabilities,
})

test("resolves a model by task type and required capabilities", () => {
  const registry = new ModelRegistry()
  registry.register(model("interpreter", ["interpretation"], ["structured-output", "reasoning"]))
  registry.register(model("coder", ["implementation"], ["code-generation"]))

  const resolved = registry.resolve({
    taskType: "interpretation",
    requiredCapabilities: ["structured-output"],
  })

  assert.equal(resolved.ok, true)
  assert.equal(resolved.value.id, "interpreter")
})

test("reports ambiguous matches instead of selecting an arbitrary model", () => {
  const registry = new ModelRegistry()
  registry.register(model("first", ["review"], ["reasoning"]))
  registry.register(model("second", ["review"], ["reasoning"]))

  const resolved = registry.resolve({ taskType: "review", requiredCapabilities: ["reasoning"] })

  assert.equal(resolved.ok, false)
  assert.equal(resolved.error.code, "AMBIGUOUS_MATCH")
})

test("uses an explicit preference only when it satisfies the request", () => {
  const registry = new ModelRegistry()
  registry.register(model("preferred", ["review"], ["reasoning"]))
  registry.register(model("other", ["review"], ["reasoning"]))

  const resolved = registry.resolve({ taskType: "review", preferredModelId: "preferred" })

  assert.equal(resolved.ok, true)
  assert.equal(resolved.value.id, "preferred")
})

test("rejects duplicate model IDs", () => {
  const registry = new ModelRegistry()
  registry.register(model("same", ["review"], []))

  const duplicate = registry.register(model("same", ["implementation"], []))

  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, "DUPLICATE_ID")
})

test("rejects models without an associated task type", () => {
  const registry = new ModelRegistry()

  const result = registry.register(model("unassociated", [], ["reasoning"]))

  assert.equal(result.ok, false)
  assert.equal(result.error.code, "INVALID_ARGUMENT")
})
