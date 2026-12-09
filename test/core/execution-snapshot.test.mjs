import assert from "node:assert/strict"
import test from "node:test"
import { createExecutionEvent, createExecutionSnapshot } from "../../src/core/execution/snapshot.ts"

const unit = (id, dependencies = []) => ({
  id,
  objective: `Complete ${id}`,
  owner: "engineering",
  dependencies,
  inputs: [],
  expectedResult: `Result for ${id}`,
  donePredicate: `Verify ${id}`,
  requiredEvidence: [],
  restrictions: [],
  status: "pending",
})

test("creates an execution snapshot with valid unit dependencies", () => {
  const result = createExecutionSnapshot({
    id: "execution-1",
    profileId: "engineering",
    objective: "Ship a verified change",
    status: "pending",
    workUnits: [unit("discover"), unit("implement", ["discover"])],
  })

  assert.equal(result.ok, true)
  assert.equal(result.value.workUnits.length, 2)
})

test("rejects duplicate work-unit IDs", () => {
  const result = createExecutionSnapshot({
    id: "execution-1",
    profileId: "engineering",
    objective: "Ship a verified change",
    status: "pending",
    workUnits: [unit("same"), unit("same")],
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, "DUPLICATE_ID")
})

test("rejects dependencies that do not exist in the execution", () => {
  const result = createExecutionSnapshot({
    id: "execution-1",
    profileId: "engineering",
    objective: "Ship a verified change",
    status: "pending",
    workUnits: [unit("implement", ["missing"])],
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, "INVALID_DEPENDENCY")
})

test("creates an append-only event record with a positive sequence", () => {
  const result = createExecutionEvent({
    id: "event-1",
    executionId: "execution-1",
    sequence: 1,
    occurredAt: "2026-01-01T00:00:00.000Z",
    type: "execution.created",
    payload: { objective: "Ship a verified change" },
  })

  assert.equal(result.ok, true)
  assert.equal(result.value.sequence, 1)
  assert.equal(Object.isFrozen(result.value), true)
})

test("rejects invalid event sequence numbers", () => {
  const result = createExecutionEvent({
    id: "event-1",
    executionId: "execution-1",
    sequence: 0,
    occurredAt: "2026-01-01T00:00:00.000Z",
    type: "execution.created",
  })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, "INVALID_ARGUMENT")
})
