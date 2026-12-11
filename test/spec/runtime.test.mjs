import assert from "node:assert/strict"
import test from "node:test"
import { specSuccess } from "../../src/core/spec/contracts.ts"
import { SpecCommandService } from "../../src/core/spec/runtime.ts"

function fakeManager(calls) {
  return {
    create: async (input) => {
      calls.push({ operation: "create", input })
      return specSuccess({ id: input.id })
    },
    get: async (specId) => {
      calls.push({ operation: "get", specId })
      return specSuccess({ id: specId })
    },
    list: async (filter) => {
      calls.push({ operation: "list", filter })
      return specSuccess([{ id: "demo-change", title: "Demo", lifecycle: "new" }])
    },
    update: async () => specSuccess({ id: "unused" }),
    transition: async (input) => {
      calls.push({ operation: "transition", input })
      return specSuccess({ from: input.expectedCurrent, to: input.target })
    },
    validate: async (specId, level) => {
      calls.push({ operation: "validate", specId, level })
      return specSuccess({ specId, level, valid: true, issues: [] })
    },
    reconcile: async () => specSuccess({ repaired: [], pending: [] }),
  }
}

test("maps runtime-independent command requests to Spec Manager operations", async () => {
  const calls = []
  const service = new SpecCommandService(fakeManager(calls))

  await service.execute({ action: "create", input: { id: "demo-change", title: "Demo", description: "Change", actor: "tester" } })
  await service.execute({ action: "list", filter: { lifecycle: "new" } })
  await service.execute({ action: "validate", specId: "demo-change", level: "full" })
  await service.execute({
    action: "transition",
    input: { specId: "demo-change", expectedCurrent: "new", target: "specifying", reason: "Start", actor: "tester" },
  })

  assert.deepEqual(calls.map((call) => call.operation), ["create", "list", "validate", "transition"])
  assert.deepEqual(calls[1].filter, { lifecycle: "new" })
  assert.equal(calls[2].level, "full")
})

test("rejects unknown or incomplete command requests without touching the manager", async () => {
  const calls = []
  const service = new SpecCommandService(fakeManager(calls))

  const unknown = await service.execute({ action: "delete" })
  const missingId = await service.execute({ action: "validate" })

  assert.equal(unknown.success, false)
  assert.equal(unknown.error.code, "VALIDATION_FAILED")
  assert.equal(missingId.success, false)
  assert.equal(missingId.error.code, "VALIDATION_FAILED")
  assert.deepEqual(calls, [])
})
