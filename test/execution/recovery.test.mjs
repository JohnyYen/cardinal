import assert from "node:assert/strict"
import { appendFile, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { FileExecutionStateStore } from "../../src/adapters/fs/execution-state-store.ts"
import {
  createExecutionEvent,
  createExecutionSnapshot,
  EXECUTION_EVENT_TYPES,
} from "../../src/core/execution/snapshot.ts"
import { ExecutionRecoveryService } from "../../src/core/execution/recovery.ts"

const at = (sequence) => new Date(Date.UTC(2026, 4, 1, 0, sequence)).toISOString()

const unit = (id, overrides = {}) => ({
  id,
  objective: `Complete ${id}`,
  owner: "engineering",
  dependencies: [],
  inputs: [],
  expectedResult: `Result for ${id}`,
  donePredicate: `Verify ${id}`,
  requiredEvidence: [],
  restrictions: [],
  status: "pending",
  ...overrides,
})

const plan = () => [unit("discover"), unit("implement", { dependencies: ["discover"] })]

function snapshot(overrides = {}) {
  const result = createExecutionSnapshot({
    id: "run-1",
    profileId: "engineering",
    objective: "Ship a verified change",
    status: "in_progress",
    workUnits: plan(),
    ...overrides,
  })
  assert.equal(result.ok, true)
  return result.value
}

let eventCounter = 0

function event(sequence, type, payload = {}, overrides = {}) {
  eventCounter += 1
  const result = createExecutionEvent({
    id: `event-${eventCounter}`,
    executionId: "run-1",
    sequence,
    occurredAt: at(sequence),
    type,
    payload,
    ...overrides,
  })
  assert.equal(result.ok, true)
  return result.value
}

const created = (sequence = 1) =>
  event(sequence, EXECUTION_EVENT_TYPES.created, {
    profileId: "engineering",
    objective: "Ship a verified change",
    workUnits: plan(),
  })

async function withRecovery(t) {
  const root = await mkdtemp(path.join(tmpdir(), "cardinal-recovery-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const store = new FileExecutionStateStore(root)
  return { root, store, recovery: new ExecutionRecoveryService(store) }
}

test("recovers a completed execution with results, evidence, and commits", async (t) => {
  const { store, recovery } = await withRecovery(t)
  await store.write(snapshot())
  await store.append(created())
  await store.append(
    event(2, EXECUTION_EVENT_TYPES.workUnitStatusChanged, { status: "running" }, { workUnitId: "discover" }),
  )
  await store.append(
    event(3, EXECUTION_EVENT_TYPES.evidenceRecorded, {
      evidence: {
        id: "evidence-1",
        workUnitId: "discover",
        kind: "command",
        reference: "npm test",
        capturedAt: at(3),
      },
    }),
  )
  await store.append(
    event(4, EXECUTION_EVENT_TYPES.workUnitResultRecorded, {
      result: {
        workUnitId: "discover",
        summary: "Mapped the behavior",
        evidenceIds: ["evidence-1"],
        producedAt: at(4),
      },
    }),
  )
  await store.append(
    event(5, EXECUTION_EVENT_TYPES.workUnitStatusChanged, { status: "completed" }, { workUnitId: "discover" }),
  )
  await store.append(
    event(6, EXECUTION_EVENT_TYPES.workUnitStatusChanged, { status: "completed" }, { workUnitId: "implement" }),
  )
  await store.append(
    event(7, EXECUTION_EVENT_TYPES.commitRecorded, {
      commit: { id: "commit-1", workUnitId: "implement", reference: "abc1234", recordedAt: at(7) },
    }),
  )
  await store.append(event(8, EXECUTION_EVENT_TYPES.statusChanged, { status: "completed" }))

  const report = await recovery.recover("run-1")

  assert.equal(report.ok, true)
  const value = report.value
  assert.equal(value.status, "completed")
  assert.deepEqual(value.finishedWorkUnits, ["discover", "implement"])
  assert.deepEqual(value.pendingWorkUnits, [])
  assert.deepEqual(value.interruptedWorkUnits, [])
  assert.equal(value.results.length, 1)
  assert.equal(value.evidence.length, 1)
  assert.equal(value.commits.length, 1)
  assert.deepEqual(value.uncertainExternalOperations, [])
  assert.deepEqual(value.issues, [])
  assert.equal(value.consistent, true)
  assert.equal(value.safeToResume, true)
  assert.equal(value.reconciledSnapshot.status, "completed")
})

test("replays confirmed events past a stale snapshot checkpoint", async (t) => {
  const { store, recovery } = await withRecovery(t)
  await store.write(snapshot({ recovery: { lastEventSequence: 2 } }))
  await store.append(created())
  await store.append(
    event(2, EXECUTION_EVENT_TYPES.workUnitStatusChanged, { status: "running" }, { workUnitId: "implement" }),
  )
  await store.append(
    event(3, EXECUTION_EVENT_TYPES.workUnitStatusChanged, { status: "completed" }, { workUnitId: "implement" }),
  )

  const report = await recovery.recover("run-1")

  assert.equal(report.ok, true)
  assert.equal(report.value.snapshotSequence, 2)
  assert.equal(report.value.eventSequence, 3)
  assert.deepEqual(report.value.finishedWorkUnits, ["implement"])
  assert.ok(report.value.nextActions.includes("Persist the reconciled snapshot at event sequence 3."))
})

test("flags an interrupted unit and an in-flight external operation instead of finishing them", async (t) => {
  const { store, recovery } = await withRecovery(t)
  await store.write(snapshot())
  await store.append(created())
  await store.append(
    event(2, EXECUTION_EVENT_TYPES.workUnitStatusChanged, { status: "running" }, { workUnitId: "implement" }),
  )
  await store.append(
    event(3, EXECUTION_EVENT_TYPES.externalOperationStarted, {
      operation: {
        id: "operation-1",
        workUnitId: "implement",
        kind: "git-push",
        description: "Push the branch",
        status: "started",
        startedAt: at(3),
      },
    }),
  )

  const first = await recovery.recover("run-1")

  assert.deepEqual(first.value.interruptedWorkUnits, ["implement"])
  assert.deepEqual(first.value.completedExternalOperations, [])
  assert.equal(first.value.uncertainExternalOperations.length, 1)
  assert.equal(first.value.uncertainExternalOperations[0].reason, "started-without-outcome")
  assert.equal(first.value.safeToResume, false)
  assert.match(first.value.nextActions.join("\n"), /Reconcile external operation 'operation-1'/)

  await store.append(
    event(4, EXECUTION_EVENT_TYPES.externalOperationFinished, {
      operationId: "operation-1",
      status: "completed",
      finishedAt: at(4),
    }),
  )
  const second = await recovery.recover("run-1")

  assert.deepEqual(second.value.uncertainExternalOperations, [])
  assert.deepEqual(second.value.completedExternalOperations.map((item) => item.id), ["operation-1"])
  assert.equal(second.value.safeToResume, true)
})

test("keeps a snapshot-recorded operation uncertain when the journal does not confirm it", async (t) => {
  const { store, recovery } = await withRecovery(t)
  await store.write(
    snapshot({
      externalOperations: [
        {
          id: "operation-1",
          kind: "deploy",
          description: "Deploy the service",
          status: "completed",
          startedAt: at(1),
          finishedAt: at(2),
        },
      ],
    }),
  )
  await store.append(created())

  const report = await recovery.recover("run-1")

  assert.equal(report.value.uncertainExternalOperations.length, 1)
  assert.equal(report.value.uncertainExternalOperations[0].reason, "unconfirmed-outcome")
  assert.ok(report.value.issues.some((issue) => issue.code === "UNCONFIRMED_OPERATION"))
  assert.deepEqual(report.value.completedExternalOperations, [])
  assert.equal(report.value.safeToResume, false)
})

test("reports a snapshot that claims events the journal does not contain", async (t) => {
  const { store, recovery } = await withRecovery(t)
  await store.write(snapshot({ recovery: { lastEventSequence: 9 } }))
  await store.append(created())

  const report = await recovery.recover("run-1")

  assert.ok(report.value.issues.some((issue) => issue.code === "SNAPSHOT_AHEAD"))
  assert.equal(report.value.consistent, false)
  assert.equal(report.value.safeToResume, false)
})

test("rebuilds the plan from the journal when the snapshot is missing", async (t) => {
  const { store, recovery } = await withRecovery(t)
  await store.append(created())
  await store.append(
    event(2, EXECUTION_EVENT_TYPES.workUnitStatusChanged, { status: "completed" }, { workUnitId: "discover" }),
  )

  const report = await recovery.recover("run-1")

  assert.equal(report.ok, true)
  assert.equal(report.value.snapshotSequence, 0)
  assert.deepEqual(report.value.finishedWorkUnits, ["discover"])
  assert.equal(report.value.reconciledSnapshot.id, "run-1")
  assert.equal(report.value.reconciledSnapshot.workUnits.length, 2)
})

test("returns NOT_FOUND when neither a snapshot nor a journal exists", async (t) => {
  const { recovery } = await withRecovery(t)

  const report = await recovery.recover("run-1")

  assert.equal(report.ok, false)
  assert.equal(report.error.code, "NOT_FOUND")
})

test("reports duplicate journal sequences and completions without a start", async (t) => {
  const { root, store, recovery } = await withRecovery(t)
  await store.write(snapshot())
  await store.append(created())
  await store.append(event(2, EXECUTION_EVENT_TYPES.statusChanged, { status: "in_progress" }))
  await appendFile(
    path.join(root, ".cardinal", "execution", "run-1", "events.jsonl"),
    `${JSON.stringify(event(2, EXECUTION_EVENT_TYPES.statusChanged, { status: "blocked" }, { id: "event-duplicate" }))}\n`,
  )
  await store.append(
    event(3, EXECUTION_EVENT_TYPES.externalOperationFinished, {
      operationId: "operation-missing",
      status: "completed",
      finishedAt: at(3),
    }),
  )

  const report = await recovery.recover("run-1")

  assert.ok(report.value.issues.some((issue) => issue.code === "DUPLICATE_EVENT"))
  assert.ok(report.value.issues.some((issue) => issue.code === "COMPLETION_WITHOUT_START"))
  assert.deepEqual(report.value.completedExternalOperations, [])
  assert.equal(report.value.consistent, false)
})

test("reports a recorded status that contradicts the work graph", async (t) => {
  const { store, recovery } = await withRecovery(t)
  await store.write(snapshot({ status: "completed" }))
  await store.append(created())

  const report = await recovery.recover("run-1")

  assert.ok(report.value.issues.some((issue) => issue.code === "STATUS_DIVERGED"))
  assert.equal(report.value.status, "pending")
})

test("recovery is idempotent and never mutates the persisted journal", async (t) => {
  const { store, recovery } = await withRecovery(t)
  await store.write(snapshot({ recovery: { lastEventSequence: 1 } }))
  await store.append(created())
  await store.append(
    event(2, EXECUTION_EVENT_TYPES.workUnitStatusChanged, { status: "completed" }, { workUnitId: "discover" }),
  )
  await store.append(
    event(3, EXECUTION_EVENT_TYPES.externalOperationStarted, {
      operation: {
        id: "operation-1",
        workUnitId: "implement",
        kind: "deploy",
        description: "Deploy the service",
        status: "started",
        startedAt: at(3),
      },
    }),
  )

  const first = await recovery.recover("run-1")
  const second = await recovery.recover("run-1")
  const journalBefore = await store.list("run-1")

  assert.deepEqual(second, first)

  await store.write(first.value.reconciledSnapshot)
  const third = await recovery.recover("run-1")
  const journalAfter = await store.list("run-1")

  assert.deepEqual(third.value.reconciledSnapshot, first.value.reconciledSnapshot)
  assert.deepEqual(third.value.issues, first.value.issues)
  assert.equal(third.value.snapshotSequence, first.value.eventSequence)
  assert.equal(third.value.safeToResume, first.value.safeToResume)
  assert.deepEqual(journalAfter.value, journalBefore.value)

  const fourth = await recovery.recover("run-1")
  assert.deepEqual(fourth, third)
})
