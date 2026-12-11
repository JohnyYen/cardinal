import assert from "node:assert/strict"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { SpecFileStore } from "../../src/adapters/fs/spec-file-store.ts"
import { specFailure, specSuccess } from "../../src/core/spec/contracts.ts"
import { CardinalSpecManager } from "../../src/core/spec/manager.ts"

async function withManager(t) {
  const root = await mkdtemp(path.join(tmpdir(), "cardinal-spec-manager-"))
  t.after(() => rm(root, { recursive: true, force: true }))

  const events = []
  const gitCalls = []
  const store = new SpecFileStore(root)
  const manager = new CardinalSpecManager({
    store,
    events: {
      append: async (event) => {
        events.push(event)
        return specSuccess(undefined)
      },
      list: async (specId) => specSuccess(specId ? events.filter((event) => event.specId === specId) : events),
    },
    git: {
      verify: async (request) => {
        gitCalls.push(request)
        if (request.commitRefs.some((ref) => ref === "bad")) {
          return specFailure("GIT_VERIFICATION_FAILED", "Commit is not integrated in the target branch.")
        }
        return specSuccess({
          specId: request.specId,
          targetBranch: request.targetBranch,
          targetHead: "target-head",
          integratedCommits: request.commitRefs,
          strategy: request.strategy,
          verifiedAt: "2026-02-03T04:05:06.000Z",
        })
      },
    },
    gitContext: { repositoryRoot: root, targetBranch: "main", strategy: "merge" },
    clock: { now: () => new Date("2026-02-03T04:05:06.000Z") },
    operationIds: (() => {
      let count = 0
      return { operationId: () => `op-${++count}` }
    })(),
  })

  return { root, store, manager, events, gitCalls }
}

const input = (id = "demo-change") => ({
  id,
  title: "Demo change",
  description: "A bounded change used by manager tests.",
  actor: "tester",
})

test("creates, reads and filters specs", async (t) => {
  const { manager } = await withManager(t)

  const created = await manager.create(input())
  const duplicate = await manager.create(input())
  const read = await manager.get("demo-change")
  const listed = await manager.list({ lifecycle: "new", query: "demo" })

  assert.equal(created.success, true)
  assert.equal(created.data.lifecycle, "new")
  assert.equal(created.data.title, "Demo change")
  assert.equal(duplicate.success, false)
  assert.equal(duplicate.error.code, "SPEC_ALREADY_EXISTS")
  assert.equal(read.success, true)
  assert.equal(read.data.id, "demo-change")
  assert.deepEqual(listed.data.map((summary) => summary.id), ["demo-change"])
})

test("updates one document only with the expected hash", async (t) => {
  const { manager } = await withManager(t)
  await manager.create(input())
  const read = await manager.get("demo-change")
  const specHash = read.data.hashes.spec

  const updated = await manager.update({
    specId: "demo-change",
    document: "spec",
    content: `${read.data.documents.spec}\n- Update note: added\n`,
    expectedHash: specHash,
    actor: "tester",
  })
  const stale = await manager.update({
    specId: "demo-change",
    document: "spec",
    content: "stale content",
    expectedHash: specHash,
    actor: "tester",
  })
  const current = await manager.get("demo-change")

  assert.equal(updated.success, true)
  assert.equal(stale.success, false)
  assert.equal(stale.error.code, "CONCURRENT_MODIFICATION")
  assert.doesNotMatch(current.data.documents.spec, /stale content/)
})

test("serializes updates through the spec lock", async (t) => {
  const { store, manager } = await withManager(t)
  await manager.create(input())
  const current = await manager.get("demo-change")

  const outer = await store.withLock("demo-change", async () => {
    const update = await manager.update({
      specId: "demo-change",
      document: "spec",
      content: `${current.data.documents.spec}\n- blocked update\n`,
      expectedHash: current.data.hashes.spec,
      actor: "tester",
    })
    assert.equal(update.success, false)
    assert.equal(update.error.code, "CONCURRENT_MODIFICATION")
    return specSuccess(undefined)
  })

  assert.equal(outer.success, true)
})

test("validation is read-only and reports document sections", async (t) => {
  const { root, manager } = await withManager(t)
  await manager.create(input())
  const specPath = path.join(root, "specs", "01-new", "demo-change", "spec.md")
  const before = await readFile(specPath, "utf8")

  const report = await manager.validate("demo-change", "full")
  const after = await readFile(specPath, "utf8")

  assert.equal(report.success, true)
  assert.equal(report.data.valid, true)
  assert.equal(after, before)
})

test("transitions forward, requires a rollback reason, and rejects jumps", async (t) => {
  const { manager, events } = await withManager(t)
  await manager.create(input())
  events.length = 0

  const forward = await manager.transition({
    specId: "demo-change",
    expectedCurrent: "new",
    target: "specifying",
    reason: "Specification started",
    actor: "tester",
  })
  const noReason = await manager.transition({
    specId: "demo-change",
    expectedCurrent: "specifying",
    target: "new",
    reason: " ",
    actor: "tester",
  })
  const rollback = await manager.transition({
    specId: "demo-change",
    expectedCurrent: "specifying",
    target: "new",
    reason: "Scope reduced",
    actor: "tester",
  })
  const jump = await manager.transition({
    specId: "demo-change",
    expectedCurrent: "new",
    target: "in_progress",
    reason: "Skip",
    actor: "tester",
  })

  assert.equal(forward.success, true)
  assert.equal(noReason.success, false)
  assert.equal(noReason.error.code, "INVALID_TRANSITION")
  assert.equal(rollback.success, true)
  assert.equal(jump.success, false)
  assert.equal(jump.error.code, "INVALID_TRANSITION")
  assert.deepEqual(
    events.map((event) => event.type),
    ["started", "validated", "move_confirmed", "completed", "started", "validated", "move_confirmed", "completed"],
  )
})

test("rejects a stale expected lifecycle without moving the spec", async (t) => {
  const { manager } = await withManager(t)
  await manager.create(input())

  const stale = await manager.transition({
    specId: "demo-change",
    expectedCurrent: "specifying",
    target: "in_progress",
    reason: "Stale expectation",
    actor: "tester",
  })
  const current = await manager.get("demo-change")

  assert.equal(stale.success, false)
  assert.equal(stale.error.code, "LIFECYCLE_CONFLICT")
  assert.equal(current.data.lifecycle, "new")
})

test("requires Git verification and evidence before marking a spec integrated", async (t) => {
  const { manager, gitCalls } = await withManager(t)
  await manager.create(input())
  await manager.transition({ specId: "demo-change", expectedCurrent: "new", target: "specifying", reason: "Start", actor: "tester" })
  await manager.transition({ specId: "demo-change", expectedCurrent: "specifying", target: "in_progress", reason: "Plan", actor: "tester" })

  const noEvidence = await manager.transition({
    specId: "demo-change",
    expectedCurrent: "in_progress",
    target: "integrated",
    reason: "Done",
    actor: "tester",
  })
  const notIntegrated = await manager.transition({
    specId: "demo-change",
    expectedCurrent: "in_progress",
    target: "integrated",
    reason: "Done",
    actor: "tester",
    evidence: [{ id: "e1", kind: "commit", reference: "bad" }],
  })
  const integrated = await manager.transition({
    specId: "demo-change",
    expectedCurrent: "in_progress",
    target: "integrated",
    reason: "Done",
    actor: "tester",
    evidence: [{ id: "e2", kind: "commit", reference: "abc1234" }],
  })
  const reopen = await manager.transition({
    specId: "demo-change",
    expectedCurrent: "integrated",
    target: "in_progress",
    reason: "Reopen",
    actor: "tester",
  })

  assert.equal(noEvidence.success, false)
  assert.equal(noEvidence.error.code, "GIT_VERIFICATION_FAILED")
  assert.equal(notIntegrated.success, false)
  assert.equal(notIntegrated.error.code, "GIT_VERIFICATION_FAILED")
  assert.equal(integrated.success, true)
  assert.equal(integrated.data.gitEvidence.targetBranch, "main")
  assert.deepEqual(gitCalls.map((call) => call.commitRefs), [["bad"], ["abc1234"]])
  assert.equal(reopen.success, false)
  assert.equal(reopen.error.code, "INVALID_TRANSITION")
})

test("reconciles clean layouts and reports unsafe duplicates", async (t) => {
  const { root, manager } = await withManager(t)
  await manager.create(input())

  const clean = await manager.reconcile()
  assert.equal(clean.success, true)
  assert.deepEqual(clean.data.pending, [])

  const duplicate = path.join(root, "specs", "02-specifying", "demo-change")
  await mkdir(duplicate, { recursive: true })
  await writeFile(path.join(duplicate, "spec.md"), "duplicate")

  const conflicted = await manager.reconcile()
  assert.equal(conflicted.success, true)
  assert.ok(conflicted.data.pending.some((item) => item.code === "LIFECYCLE_CONFLICT"))
})
