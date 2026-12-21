import assert from "node:assert/strict"
import test from "node:test"
import {
  createExecutionEvent,
  createExecutionSnapshot,
  nextExecutionSequence,
} from "../../src/core/execution/snapshot.ts"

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

test("captures results, errors, approvals, evidence, external operations, commits, and recovery info", () => {
  const result = createExecutionSnapshot({
    id: "execution-1",
    profileId: "engineering",
    objective: "Ship a verified change",
    status: "in_progress",
    workUnits: [unit("discover"), unit("implement", ["discover"])],
    results: [
      {
        workUnitId: "discover",
        summary: "Mapped the current behavior",
        detail: "One entrypoint",
        evidenceIds: ["evidence-1"],
        producedAt: "2026-01-01T00:01:00.000Z",
      },
    ],
    errors: [
      {
        id: "error-1",
        workUnitId: "implement",
        code: "COMMAND_FAILED",
        message: "The test command failed",
        retryable: true,
        occurredAt: "2026-01-01T00:02:00.000Z",
      },
    ],
    approvals: [
      {
        id: "approval-1",
        workUnitId: "implement",
        reason: "Irreversible migration",
        status: "pending",
        requestedAt: "2026-01-01T00:03:00.000Z",
      },
    ],
    evidence: [
      {
        id: "evidence-1",
        workUnitId: "discover",
        kind: "command",
        reference: "npm test",
        capturedAt: "2026-01-01T00:01:00.000Z",
      },
    ],
    externalOperations: [
      {
        id: "operation-1",
        workUnitId: "implement",
        kind: "git-push",
        description: "Push the branch",
        status: "started",
        startedAt: "2026-01-01T00:04:00.000Z",
      },
    ],
    commits: [
      {
        id: "commit-1",
        workUnitId: "implement",
        reference: "abc1234",
        message: "feat: change",
        recordedAt: "2026-01-01T00:05:00.000Z",
      },
    ],
    recovery: { lastEventSequence: 7, recoveredAt: "2026-01-01T00:06:00.000Z", notes: ["resumed once"] },
  })

  assert.equal(result.ok, true)
  assert.equal(result.value.results.length, 1)
  assert.equal(result.value.errors.length, 1)
  assert.equal(result.value.approvals.length, 1)
  assert.equal(result.value.evidence.length, 1)
  assert.equal(result.value.externalOperations.length, 1)
  assert.equal(result.value.commits.length, 1)
  assert.equal(result.value.recovery.lastEventSequence, 7)
  assert.equal(Object.isFrozen(result.value.recovery.notes), true)
})

test("defaults the optional execution records when they are absent", () => {
  const result = createExecutionSnapshot({
    id: "execution-1",
    profileId: "engineering",
    objective: "Ship a verified change",
    status: "pending",
    workUnits: [unit("discover")],
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.value.results, [])
  assert.deepEqual(result.value.externalOperations, [])
  assert.deepEqual(result.value.recovery, { lastEventSequence: 0 })
})

test("rejects duplicate record IDs and unknown work-unit references", () => {
  const base = {
    id: "execution-1",
    profileId: "engineering",
    objective: "Ship a verified change",
    status: "pending",
    workUnits: [unit("discover")],
  }
  const evidence = { id: "evidence-1", kind: "command", reference: "npm test", capturedAt: "2026-01-01T00:00:00.000Z" }

  const duplicate = createExecutionSnapshot({ ...base, evidence: [evidence, evidence] })
  const unknownUnit = createExecutionSnapshot({
    ...base,
    results: [{ workUnitId: "missing", summary: "Result", producedAt: "2026-01-01T00:00:00.000Z" }],
  })

  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, "DUPLICATE_ID")
  assert.equal(unknownUnit.ok, false)
  assert.equal(unknownUnit.error.code, "DEPENDENCY_NOT_FOUND")
})

test("rejects invalid recovery checkpoints and terminal external operations without a finish time", () => {
  const base = {
    id: "execution-1",
    profileId: "engineering",
    objective: "Ship a verified change",
    status: "pending",
    workUnits: [unit("discover")],
  }

  const negativeSequence = createExecutionSnapshot({ ...base, recovery: { lastEventSequence: -1 } })
  const unfinishedOperation = createExecutionSnapshot({
    ...base,
    externalOperations: [
      {
        id: "operation-1",
        kind: "git-push",
        description: "Push the branch",
        status: "completed",
        startedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  })

  assert.equal(negativeSequence.ok, false)
  assert.equal(negativeSequence.error.code, "INVALID_ARGUMENT")
  assert.equal(unfinishedOperation.ok, false)
  assert.equal(unfinishedOperation.error.code, "INVALID_ARGUMENT")
})

test("computes the next event sequence from the journal", () => {
  const event = (sequence) =>
    createExecutionEvent({
      id: `event-${sequence}`,
      executionId: "execution-1",
      sequence,
      occurredAt: "2026-01-01T00:00:00.000Z",
      type: "execution.created",
    }).value

  assert.equal(nextExecutionSequence([]), 1)
  assert.equal(nextExecutionSequence([event(1), event(2)]), 3)
})
