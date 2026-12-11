import assert from "node:assert/strict"
import { appendFile, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { SpecEventJournal } from "../../src/adapters/fs/spec-event-journal.ts"

const event = (id, specId = "demo-change") => ({
  operationId: `op-${id}`,
  specId,
  type: id === "1" ? "started" : "completed",
  at: "2026-02-03T04:05:06.000Z",
})

async function withJournal(t) {
  const root = await mkdtemp(path.join(tmpdir(), "cardinal-spec-events-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  return { root, journal: new SpecEventJournal(root) }
}

test("appends events in order and filters by spec", async (t) => {
  const { journal } = await withJournal(t)
  await journal.append(event("1"))
  await journal.append(event("2"))
  await journal.append(event("3", "other-change"))

  const all = await journal.list()
  const filtered = await journal.list("demo-change")

  assert.equal(all.success, true)
  assert.deepEqual(all.data.map((item) => item.operationId), ["op-1", "op-2", "op-3"])
  assert.equal(filtered.success, true)
  assert.deepEqual(filtered.data.map((item) => item.operationId), ["op-1", "op-2"])
})

test("returns an empty history for a new project", async (t) => {
  const { journal } = await withJournal(t)

  const result = await journal.list()

  assert.equal(result.success, true)
  assert.deepEqual(result.data, [])
})

test("reports a corrupt event history instead of silently dropping entries", async (t) => {
  const { root, journal } = await withJournal(t)
  await journal.append(event("1"))
  await appendFile(path.join(root, "specs", ".cardinal", "events.jsonl"), "{not-json}\n")

  const result = await journal.list()

  assert.equal(result.success, false)
  assert.equal(result.error.code, "STORAGE_ERROR")
})
