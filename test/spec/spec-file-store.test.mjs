import assert from "node:assert/strict"
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { SpecFileStore } from "../../src/adapters/fs/spec-file-store.ts"
import { createInitialDocuments } from "../../src/core/spec/documents.ts"
import { specSuccess } from "../../src/core/spec/contracts.ts"

const documents = createInitialDocuments(
  { id: "demo-change", title: "Demo change", description: "A bounded change.", actor: "tester" },
  new Date("2026-01-02T03:04:05.000Z"),
)

async function withStore(t) {
  const root = await mkdtemp(path.join(tmpdir(), "cardinal-spec-store-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  return { root, store: new SpecFileStore(root) }
}

test("creates the four lifecycle directories at the project root", async (t) => {
  const { root, store } = await withStore(t)

  const layout = await store.ensureLayout()

  assert.equal(layout.success, true)
  for (const directory of ["01-new", "02-specifying", "03-in-progress", "04-integrated"]) {
    await access(path.join(root, "specs", directory))
  }
})

test("creates a two-document spec and reads it back with hashes", async (t) => {
  const { store } = await withStore(t)

  const created = await store.create({ id: "demo-change", documents })
  const read = await store.read("demo-change")
  const list = await store.list()

  assert.equal(created.success, true)
  assert.equal(read.success, true)
  assert.equal(read.data.lifecycle, "new")
  assert.match(read.data.documents.spec.hash, /^[a-f0-9]{64}$/)
  assert.match(read.data.documents.phases.hash, /^[a-f0-9]{64}$/)
  assert.deepEqual(read.data.extraEntries, [])
  assert.deepEqual(list.data.map((item) => item.id), ["demo-change"])
})

test("rejects duplicate and unsafe spec IDs", async (t) => {
  const { store } = await withStore(t)
  await store.create({ id: "demo-change", documents })

  const duplicate = await store.create({ id: "demo-change", documents })
  const unsafe = await store.create({ id: "../escape", documents })

  assert.equal(duplicate.success, false)
  assert.equal(duplicate.error.code, "SPEC_ALREADY_EXISTS")
  assert.equal(unsafe.success, false)
  assert.equal(unsafe.error.code, "INVALID_SPEC_ID")
})

test("optimistic writes reject a stale hash without changing the document", async (t) => {
  const { store } = await withStore(t)
  await store.create({ id: "demo-change", documents })
  const original = await store.read("demo-change")

  const updated = await store.writeDocument(
    "demo-change",
    "spec",
    `${original.data.documents.spec.content}\n- Note: updated\n`,
    original.data.documents.spec.hash,
  )
  const stale = await store.writeDocument("demo-change", "spec", "stale content", "not-the-hash")
  const current = await store.read("demo-change")

  assert.equal(updated.success, true)
  assert.equal(stale.success, false)
  assert.equal(stale.error.code, "CONCURRENT_MODIFICATION")
  assert.doesNotMatch(current.data.documents.spec.content, /stale content/)
})

test("moves a spec between lifecycle directories and derives the new state", async (t) => {
  const { root, store } = await withStore(t)
  await store.create({ id: "demo-change", documents })

  const moved = await store.move("demo-change", "new", "specifying")
  const read = await store.read("demo-change")

  assert.equal(moved.success, true)
  assert.equal(read.data.lifecycle, "specifying")
  await assert.rejects(access(path.join(root, "specs", "01-new", "demo-change")))
  await access(path.join(root, "specs", "02-specifying", "demo-change", "spec.md"))
})

test("holds one exclusive lock per spec and releases it afterwards", async (t) => {
  const { store } = await withStore(t)

  const outer = await store.withLock("demo-change", async () => {
    const inner = await store.withLock("demo-change", async () => specSuccess("inner"))
    assert.equal(inner.success, false)
    assert.equal(inner.error.code, "LIFECYCLE_CONFLICT")
    return specSuccess("outer")
  })
  const later = await store.withLock("demo-change", async () => specSuccess("later"))

  assert.equal(outer.success, true)
  assert.equal(later.success, true)
})

test("keeps the active lock when a nested acquisition fails", async (t) => {
  const { store } = await withStore(t)

  const outer = await store.withLock("demo-change", async () => {
    const inner = await store.withLock("demo-change", async () => specSuccess("inner"))
    assert.equal(inner.success, false)

    const third = await store.withLock("demo-change", async () => specSuccess("third"))
    assert.equal(third.success, false)
    assert.equal(third.error.code, "LIFECYCLE_CONFLICT")
    return specSuccess("outer")
  })

  assert.equal(outer.success, true)
})

test("reports duplicate locations and unexpected directory entries", async (t) => {
  const { root, store } = await withStore(t)
  await store.create({ id: "demo-change", documents })
  await writeFile(path.join(root, "specs", "01-new", "demo-change", "notes.md"), "extra")
  await store.ensureLayout()
  await writeFile(path.join(root, "specs", "02-specifying", "demo-change-marker"), "marker")
  const duplicateRoot = path.join(root, "specs", "02-specifying", "demo-change")
  await (await import("node:fs/promises")).mkdir(duplicateRoot, { recursive: true })
  await writeFile(path.join(duplicateRoot, "spec.md"), "duplicate")

  const read = await store.read("demo-change")

  assert.equal(read.success, false)
  assert.equal(read.error.code, "LIFECYCLE_CONFLICT")

  await rm(duplicateRoot, { recursive: true, force: true })
  const withExtra = await store.read("demo-change")
  assert.equal(withExtra.success, true)
  assert.deepEqual(withExtra.data.extraEntries, ["notes.md"])
  assert.equal(await readFile(path.join(root, "specs", "01-new", "demo-change", "spec.md"), "utf8"), documents.spec)
})
