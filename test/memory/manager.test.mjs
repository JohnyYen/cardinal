import assert from "node:assert/strict"
import test from "node:test"
import { memorySuccess } from "../../src/core/memory/contracts.ts"
import { MemoryManager } from "../../src/core/memory/manager.ts"

const record = (overrides = {}) => ({
  id: "memory-1",
  scope: "spec",
  projectId: "project-a",
  specId: "spec-1",
  content: "Remembered decision",
  ...overrides,
})

function fakeProvider(results = [record()]) {
  const calls = []
  return {
    calls,
    recall: async (query) => {
      calls.push({ operation: "recall", query })
      return memorySuccess(Object.freeze(results))
    },
    store: async (input) => {
      calls.push({ operation: "store", input })
      return memorySuccess(record({ id: "saved-1", scope: input.scope, content: input.content }))
    },
  }
}

test("validates identity for every memory scope", async () => {
  const manager = new MemoryManager()

  const specWithoutIds = await manager.recall({ scope: "spec", text: "query" })
  const globalWithProject = await manager.recall({ scope: "global", projectId: "project-a", text: "query" })
  const projectWithSpec = await manager.recall({ scope: "project", projectId: "project-a", specId: "spec-1", text: "query" })

  for (const result of [specWithoutIds, globalWithProject, projectWithSpec]) {
    assert.equal(result.ok, false)
    assert.equal(result.error.code, "INVALID_SCOPE")
  }
})

test("returns no memories when Engram is unavailable", async () => {
  const manager = new MemoryManager()

  const recalled = await manager.recall({ scope: "global", text: "query" })

  assert.equal(recalled.ok, true)
  assert.deepEqual(recalled.value, [])
})

test("forwards the exact scope and filters memories from other specs", async () => {
  const provider = fakeProvider([
    record(),
    record({ id: "other-spec", specId: "spec-2" }),
    record({ id: "global", scope: "global", projectId: undefined, specId: undefined }),
    record({ id: "other-project", projectId: "project-b" }),
  ])
  const manager = new MemoryManager(provider)
  const scope = { scope: "spec", projectId: "project-a", specId: "spec-1", text: "query", limit: 5 }

  const recalled = await manager.recall(scope)

  assert.equal(provider.calls[0].query.scope, "spec")
  assert.equal(provider.calls[0].query.projectId, "project-a")
  assert.equal(provider.calls[0].query.specId, "spec-1")
  assert.deepEqual(recalled.value.map((item) => item.id), ["memory-1", "global"])
})

test("requires approval for global writes and reports an unavailable provider for scoped writes", async () => {
  const provider = fakeProvider()
  const manager = new MemoryManager(provider)

  const global = await manager.remember({ scope: "global", title: "Global", content: "Reusable" })
  const withoutProvider = await new MemoryManager().remember({
    scope: "project",
    projectId: "project-a",
    title: "Project",
    content: "Decision",
  })
  const project = await manager.remember({
    scope: "project",
    projectId: "project-a",
    title: "Project",
    content: "Decision",
  })

  assert.equal(global.ok, false)
  assert.equal(global.error.code, "APPROVAL_REQUIRED")
  assert.equal(withoutProvider.ok, false)
  assert.equal(withoutProvider.error.code, "PROVIDER_UNAVAILABLE")
  assert.equal(project.ok, true)
  assert.equal(provider.calls.length, 1)
  assert.equal(provider.calls[0].input.scope, "project")
})

test("allows only one-step promotions and flags global promotion for approval", async () => {
  const manager = new MemoryManager()
  const spec = record()
  const project = record({ id: "memory-2", scope: "project", specId: undefined })

  const toProject = await manager.proposePromotion(spec, "project", "Reusable across the project")
  const toGlobal = await manager.proposePromotion(project, "global", "Reusable across projects")
  const skip = await manager.proposePromotion(spec, "global", "Skip a level")
  const noReason = await manager.proposePromotion(spec, "project", " ")

  assert.equal(toProject.ok, true)
  assert.equal(toProject.value.requiresApproval, false)
  assert.equal(toGlobal.ok, true)
  assert.equal(toGlobal.value.requiresApproval, true)
  assert.equal(skip.ok, false)
  assert.equal(skip.error.code, "PROMOTION_NOT_ALLOWED")
  assert.equal(noReason.ok, false)
  assert.equal(noReason.error.code, "INVALID_ARGUMENT")
})
