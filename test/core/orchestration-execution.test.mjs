import assert from "node:assert/strict"
import test from "node:test"
import { executionProgress, toExecutionSnapshot } from "../../src/core/orchestration/execution.ts"
import { buildWorkGraph } from "../../src/core/orchestration/graph-builder.ts"

const draft = (id, extra = {}) => ({
  id,
  objective: `Complete ${id}`,
  requiredCapabilities: [],
  expectedResult: `${id} result`,
  donePredicate: `${id} is verified`,
  requiredEvidence: ["test-results"],
  constraints: ["no-network"],
  ...extra,
})

const graph = () => {
  const built = buildWorkGraph(
    {
      id: "graph-1",
      goal: "Ship a change",
      workUnits: [draft("a"), draft("b", { dependencies: ["a"] }), draft("c")],
    },
    { agents: [{ id: "worker", capabilities: [] }] },
  )
  assert.equal(built.ok, true)
  return built.value
}

test("projects a work graph into the shared Execution State contract", () => {
  const snapshot = toExecutionSnapshot(graph(), {
    id: "execution-1",
    status: "in_progress",
    workUnitStatuses: { a: "completed" },
  })

  assert.equal(snapshot.ok, true)
  assert.equal(snapshot.value.id, "execution-1")
  assert.equal(snapshot.value.profileId, "engineering")
  assert.equal(snapshot.value.objective, "Ship a change")
  assert.deepEqual(
    snapshot.value.workUnits.map((unit) => unit.status),
    ["completed", "pending", "pending"],
  )
  assert.deepEqual(snapshot.value.workUnits[0].restrictions, ["no-network"])
  assert.deepEqual(snapshot.value.workUnits[1].dependencies, ["a"])
})

test("rejects an invalid execution status through the shared validator", () => {
  const snapshot = toExecutionSnapshot(graph(), { id: "execution-1", status: "nonsense" })

  assert.equal(snapshot.ok, false)
  assert.equal(snapshot.error.code, "INVALID_ARGUMENT")
})

test("summarizes recovery progress from a persisted snapshot", () => {
  const snapshot = toExecutionSnapshot(graph(), {
    id: "execution-2",
    status: "in_progress",
    workUnitStatuses: { a: "completed", c: "failed" },
  })
  assert.equal(snapshot.ok, true)

  const progress = executionProgress(snapshot.value)

  assert.deepEqual(progress.completed, ["a"])
  assert.deepEqual(progress.failed, ["c"])
  assert.deepEqual(progress.pending, ["b"])
  assert.deepEqual(progress.ready, ["b"])
  assert.deepEqual(progress.running, [])
  assert.deepEqual(progress.blocked, [])
  assert.deepEqual(progress.cancelled, [])
})
