import assert from "node:assert/strict"
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { FeatureMapFileStore } from "../../src/adapters/fs/feature-map-store.ts"
import { FeatureMapService } from "../../src/core/feature-map/manager.ts"
import { serializeFeatureMap } from "../../src/core/feature-map/yaml.ts"

const feature = (overrides = {}) => ({
  id: "plugin-foundation",
  name: "Plugin foundation",
  summary: "Registers the agent, commands and Skills: global only.",
  certainty: "confirmed",
  entrypoints: ["src/index.ts", "index.ts"],
  components: ["OpenCodeConfigAdapter"],
  rules: ["Does not change the default agent."],
  flows: ["User selects the cardinal agent."],
  verifications: ["test/plugin/plugin-entrypoint.test.mjs"],
  ...overrides,
})

async function withService(t) {
  const root = await mkdtemp(path.join(tmpdir(), "cardinal-feature-map-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  return { root, service: new FeatureMapService(new FeatureMapFileStore(root)) }
}

test("creates the project Feature Map exactly once", async (t) => {
  const { root, service } = await withService(t)

  const created = await service.create({ project: "cardinal", features: [feature()] })
  const duplicate = await service.create({ project: "cardinal" })
  const content = await readFile(path.join(root, "feature-map.yaml"), "utf8")

  assert.equal(created.ok, true)
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, "FEATURE_MAP_ALREADY_EXISTS")
  assert.match(content, /^project: "cardinal"$/m)
  assert.match(content, /plugin-foundation/)
})

test("queries features by certainty and text", async (t) => {
  const { service } = await withService(t)
  await service.create({
    project: "cardinal",
    features: [
      feature(),
      feature({ id: "memory-boundary", name: "Memory boundary", certainty: "inferred", summary: "Engram is optional." }),
    ],
  })

  const inferred = await service.query({ certainty: "inferred" })
  const text = await service.query({ text: "engram" })

  assert.equal(inferred.ok, true)
  assert.deepEqual(inferred.value.map((item) => item.id), ["memory-boundary"])
  assert.equal(text.ok, true)
  assert.deepEqual(text.value.map((item) => item.id), ["memory-boundary"])
})

test("adds and replaces features without silently overwriting", async (t) => {
  const { service } = await withService(t)
  await service.create({ project: "cardinal", features: [feature()] })

  const replaced = await service.update({ feature: feature({ name: "Updated foundation" }), replace: true })
  const duplicate = await service.update({ feature: feature({ name: "Duplicate" }) })
  const added = await service.update({ feature: feature({ id: "spec-manager", name: "Spec Manager" }) })

  assert.equal(replaced.ok, true)
  assert.equal(replaced.value.features.find((item) => item.id === "plugin-foundation").name, "Updated foundation")
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, "DUPLICATE_FEATURE")
  assert.equal(added.ok, true)
  assert.equal(added.value.features.length, 2)
})

test("validates reference consistency and reports missing maps", async (t) => {
  const { root, service } = await withService(t)

  const missing = await service.validate()
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, "FEATURE_MAP_NOT_FOUND")

  await service.create({ project: "cardinal", features: [feature()] })
  const clean = await service.validate()
  assert.equal(clean.ok, true)
  assert.equal(clean.value.valid, true)

  const rejected = await service.update({
    feature: feature({ entrypoints: ["src/index.ts", "src/index.ts"], components: [], verifications: [] }),
    replace: true,
  })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, "INVALID_FEATURE_MAP")
  const unchanged = await service.validate()
  assert.equal(unchanged.value.valid, true)

  await writeFile(
    path.join(root, "feature-map.yaml"),
    serializeFeatureMap({
      version: 1,
      project: "cardinal",
      features: [feature({ entrypoints: ["src/index.ts", "src/index.ts"], components: [], verifications: [] })],
    }),
  )
  const invalid = await service.validate()
  assert.equal(invalid.ok, true)
  assert.equal(invalid.value.valid, false)
  assert.ok(invalid.value.issues.some((issue) => issue.code === "DUPLICATE_REFERENCE"))
})

test("never creates a hidden .engineering directory", async (t) => {
  const { root, service } = await withService(t)
  await service.create({ project: "cardinal" })

  await access(path.join(root, "feature-map.yaml"))
  await assert.rejects(access(path.join(root, ".engineering")))
})
