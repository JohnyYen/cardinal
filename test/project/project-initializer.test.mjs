import assert from "node:assert/strict"
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { FeatureMapFileStore } from "../../src/adapters/fs/feature-map-store.ts"
import { initializeProject } from "../../src/adapters/fs/project-initializer.ts"
import { FeatureMapService } from "../../src/core/feature-map/manager.ts"
import { SPEC_DIRECTORIES, SPEC_LIFECYCLES } from "../../src/core/spec/contracts.ts"

const specLayout = SPEC_LIFECYCLES.map((lifecycle) => path.posix.join("specs", SPEC_DIRECTORIES[lifecycle]))
const initializedEntries = [...specLayout, "feature-map.yaml"]

async function withProject(t) {
  const parent = await mkdtemp(path.join(tmpdir(), "cardinal-project-init-"))
  t.after(() => rm(parent, { recursive: true, force: true }))
  const root = path.join(parent, "sample-project")
  await mkdir(root)
  return { parent, root }
}

test("initializes the spec layout and a minimal feature map in a fresh project", async (t) => {
  const { root } = await withProject(t)

  const result = await initializeProject(root, { projectName: "sample" })

  assert.equal(result.ok, true)
  assert.equal(result.value.projectRoot, root)
  assert.equal(result.value.projectName, "sample")
  assert.deepEqual(result.value.created, initializedEntries)
  assert.deepEqual(result.value.existing, [])

  for (const relative of specLayout) await access(path.join(root, relative))

  const content = await readFile(path.join(root, "feature-map.yaml"), "utf8")
  assert.match(content, /^version: 1$/m)
  assert.match(content, /^project: "sample"$/m)
  assert.match(content, /^features:$/m)

  const validation = await new FeatureMapService(new FeatureMapFileStore(root)).validate()
  assert.equal(validation.ok, true)
  assert.equal(validation.value.valid, true)
})

test("re-running is idempotent and reports what already exists", async (t) => {
  const { root } = await withProject(t)
  const first = await initializeProject(root, { projectName: "sample" })
  assert.equal(first.ok, true)
  const featureMapBefore = await readFile(path.join(root, "feature-map.yaml"), "utf8")

  const second = await initializeProject(root, { projectName: "sample" })

  assert.equal(second.ok, true)
  assert.deepEqual(second.value.created, [])
  assert.deepEqual(second.value.existing, initializedEntries)
  assert.equal(await readFile(path.join(root, "feature-map.yaml"), "utf8"), featureMapBefore)
})

test("preserves an existing feature map unchanged", async (t) => {
  const { root } = await withProject(t)
  const original = [
    "version: 1",
    'project: "owner-project"',
    "features:",
    '  - id: "owner-feature"',
    '    name: "Owner feature"',
    '    summary: "Written by the project owner."',
    '    certainty: "inferred"',
    "    entrypoints: []",
    "    components: []",
    "    rules: []",
    "    flows: []",
    "    verifications: []",
    "",
  ].join("\n")
  await writeFile(path.join(root, "feature-map.yaml"), original)

  const result = await initializeProject(root, { projectName: "sample" })

  assert.equal(result.ok, true)
  assert.ok(result.value.existing.includes("feature-map.yaml"))
  assert.ok(!result.value.created.includes("feature-map.yaml"))
  assert.equal(await readFile(path.join(root, "feature-map.yaml"), "utf8"), original)
})

test("writes only inside the project root", async (t) => {
  const { parent, root } = await withProject(t)
  const parentBefore = (await readdir(parent)).sort()

  const result = await initializeProject(root, { projectName: "sample" })

  assert.equal(result.ok, true)
  assert.deepEqual((await readdir(parent)).sort(), parentBefore)
  assert.deepEqual((await readdir(root)).sort(), ["feature-map.yaml", "specs"])
})

test("rejects a missing project root without creating it", async (t) => {
  const { parent } = await withProject(t)
  const missing = path.join(parent, "missing")

  const result = await initializeProject(missing)

  assert.equal(result.ok, false)
  assert.equal(result.error.code, "PROJECT_ROOT_INVALID")
  await assert.rejects(access(missing))
})

test("refuses to replace a file where a lifecycle directory belongs", async (t) => {
  const { root } = await withProject(t)
  await mkdir(path.join(root, "specs"))
  await writeFile(path.join(root, "specs", "01-new"), "keep me")

  const result = await initializeProject(root, { projectName: "sample" })

  assert.equal(result.ok, false)
  assert.equal(result.error.code, "SPEC_LAYOUT_FAILED")
  assert.equal(await readFile(path.join(root, "specs", "01-new"), "utf8"), "keep me")
})
