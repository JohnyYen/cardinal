import assert from "node:assert/strict"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { FileExecutionStateStore } from "../../src/adapters/fs/execution-state-store.ts"
import { createExecutionEvent, createExecutionSnapshot } from "../../src/core/execution/snapshot.ts"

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

function snapshot(overrides = {}) {
  const result = createExecutionSnapshot({
    id: "run-1",
    profileId: "engineering",
    objective: "Ship a verified change",
    status: "in_progress",
    workUnits: [unit("discover"), unit("implement", { dependencies: ["discover"] })],
    ...overrides,
  })
  assert.equal(result.ok, true)
  return result.value
}

function event(sequence, overrides = {}) {
  const result = createExecutionEvent({
    id: `event-${sequence}`,
    executionId: "run-1",
    sequence,
    occurredAt: "2026-05-01T00:00:00.000Z",
    type: "execution.status-changed",
    payload: { status: "in_progress" },
    ...overrides,
  })
  assert.equal(result.ok, true)
  return result.value
}

async function withStore(t) {
  const root = await mkdtemp(path.join(tmpdir(), "cardinal-execution-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  return { root, store: new FileExecutionStateStore(root) }
}

test("persists a full execution snapshot and reads it back", async (t) => {
  const { root, store } = await withStore(t)
  const state = snapshot({
    results: [{ workUnitId: "discover", summary: "Mapped", producedAt: "2026-05-01T00:01:00.000Z" }],
    evidence: [
      { id: "evidence-1", kind: "command", reference: "npm test", capturedAt: "2026-05-01T00:01:00.000Z" },
    ],
    externalOperations: [
      {
        id: "operation-1",
        kind: "git-push",
        description: "Push the branch",
        status: "started",
        startedAt: "2026-05-01T00:02:00.000Z",
      },
    ],
    commits: [{ id: "commit-1", reference: "abc1234", recordedAt: "2026-05-01T00:03:00.000Z" }],
    recovery: { lastEventSequence: 4 },
  })

  const written = await store.write(state)
  const read = await store.read("run-1")
  const persisted = JSON.parse(
    await readFile(path.join(root, ".cardinal", "execution", "run-1", "snapshot.json"), "utf8"),
  )

  assert.equal(written.ok, true)
  assert.equal(read.ok, true)
  assert.deepEqual(read.value, state)
  assert.equal(persisted.id, "run-1")
  assert.equal(persisted.recovery.lastEventSequence, 4)
})

test("returns undefined for an unknown execution and lists stored executions", async (t) => {
  const { store } = await withStore(t)
  await store.write(snapshot())

  const missing = await store.read("run-2")
  const listed = await store.listExecutions()

  assert.equal(missing.ok, true)
  assert.equal(missing.value, undefined)
  assert.equal(listed.ok, true)
  assert.deepEqual(listed.value, ["run-1"])
})

test("appends events in order and treats a repeated event as already appended", async (t) => {
  const { store } = await withStore(t)

  await store.append(event(1))
  await store.append(event(2))
  const repeated = await store.append(event(1))

  const listed = await store.list("run-1")

  assert.equal(repeated.ok, true)
  assert.equal(listed.ok, true)
  assert.deepEqual(listed.value.map((item) => item.sequence), [1, 2])
})

test("rejects an event that skips a sequence or reuses an ID with different content", async (t) => {
  const { store } = await withStore(t)

  const skipped = await store.append(event(2))
  await store.append(event(1))
  const conflicting = await store.append(event(1, { type: "execution.recovered" }))

  assert.equal(skipped.ok, false)
  assert.equal(skipped.error.code, "CONFLICT")
  assert.equal(conflicting.ok, false)
  assert.equal(conflicting.error.code, "CONFLICT")
})

test("rejects unsafe execution IDs without touching the filesystem", async (t) => {
  const { root, store } = await withStore(t)

  const read = await store.read("../escape")
  const append = await store.append(event(1, { executionId: "nested/escape" }))

  assert.equal(read.ok, false)
  assert.equal(read.error.code, "INVALID_ARGUMENT")
  assert.equal(append.ok, false)
  assert.equal(append.error.code, "INVALID_ARGUMENT")
  await assert.rejects(readFile(path.join(root, ".cardinal"), "utf8"))
})

test("reports corrupt snapshots and journals instead of returning partial data", async (t) => {
  const { root, store } = await withStore(t)
  const directory = path.join(root, ".cardinal", "execution", "run-1")
  await mkdir(directory, { recursive: true })
  await writeFile(path.join(directory, "snapshot.json"), "{not-json}\n")
  await writeFile(path.join(directory, "events.jsonl"), `${JSON.stringify(event(1))}\n{broken}\n`)

  const read = await store.read("run-1")
  const listed = await store.list("run-1")

  assert.equal(read.ok, false)
  assert.equal(read.error.code, "CORRUPT_SNAPSHOT")
  assert.equal(listed.ok, false)
  assert.equal(listed.error.code, "CORRUPT_JOURNAL")
})

test("refuses to regress a snapshot checkpoint", async (t) => {
  const { store } = await withStore(t)
  const newer = snapshot({ recovery: { lastEventSequence: 5 } })
  const older = snapshot({ recovery: { lastEventSequence: 3 } })

  await store.write(newer)
  const regressed = await store.write(older)
  const read = await store.read("run-1")

  assert.equal(regressed.ok, false)
  assert.equal(regressed.error.code, "CONFLICT")
  assert.equal(read.value.recovery.lastEventSequence, 5)
})

test("clears a stale lock left by an interrupted operation", async (t) => {
  const { root, store } = await withStore(t)
  const lock = path.join(root, ".cardinal", "execution", "run-1", ".lock")
  await mkdir(lock, { recursive: true })
  await writeFile(
    path.join(lock, "owner.json"),
    JSON.stringify({ pid: process.pid, acquiredAt: "2000-01-01T00:00:00.000Z" }),
  )

  const appended = await store.append(event(1))

  assert.equal(appended.ok, true)
  await assert.rejects(readFile(path.join(lock, "owner.json"), "utf8"))
})

test("serializes concurrent appends so an event is never written twice", async (t) => {
  const { store } = await withStore(t)

  const [first, second] = await Promise.all([store.append(event(1)), store.append(event(1))])
  const [third, fourth] = await Promise.all([
    store.append(event(2)),
    store.append(event(2, { id: "event-other" })),
  ])
  const listed = await store.list("run-1")

  assert.equal(first.ok, true)
  assert.equal(second.ok, true)
  assert.equal([third.ok, fourth.ok].filter(Boolean).length, 1)
  assert.equal(listed.ok, true)
  assert.deepEqual(listed.value.map((item) => item.sequence), [1, 2])
})
