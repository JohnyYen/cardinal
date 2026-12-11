import assert from "node:assert/strict"
import test from "node:test"
import { specSuccess } from "../../src/core/spec/contracts.ts"
import { SpecMemoryCoordinator } from "../../src/core/spec/memory.ts"

const scope = { projectId: "project-a", specId: "spec-1" }

test("works without an external memory provider", async () => {
  const coordinator = new SpecMemoryCoordinator()

  const recalled = await coordinator.recall(scope, "earlier decision")
  const proposed = await coordinator.propose(scope, "Reusable lesson")

  assert.equal(recalled.success, true)
  assert.deepEqual(recalled.data, [])
  assert.equal(proposed.success, true)
})

test("forwards only the exact project and spec scope", async (t) => {
  const calls = []
  const coordinator = new SpecMemoryCoordinator({
    recall: async (received, query) => {
      calls.push({ operation: "recall", received, query })
      return specSuccess(["scoped memory"])
    },
    propose: async (received, content) => {
      calls.push({ operation: "propose", received, content })
      return specSuccess(undefined)
    },
  })

  const recalled = await coordinator.recall(scope, "earlier decision")
  await coordinator.propose(scope, "Reusable lesson")

  assert.deepEqual(recalled.data, ["scoped memory"])
  assert.deepEqual(calls, [
    { operation: "recall", received: scope, query: "earlier decision" },
    { operation: "propose", received: scope, content: "Reusable lesson" },
  ])
})

test("rejects an incomplete memory scope", async () => {
  const coordinator = new SpecMemoryCoordinator()

  const result = await coordinator.recall({ projectId: "", specId: "spec-1" }, "query")

  assert.equal(result.success, false)
  assert.equal(result.error.code, "VALIDATION_FAILED")
})
