import assert from "node:assert/strict"
import test from "node:test"
import { parseFeatureMap, serializeFeatureMap } from "../../src/core/feature-map/yaml.ts"

const feature = {
  id: "plugin-foundation",
  name: "Plugin foundation",
  summary: "Registers the agent, commands and Skills: global only.",
  certainty: "confirmed",
  entrypoints: ["src/index.ts", "index.ts"],
  components: ["OpenCodeConfigAdapter"],
  rules: ["Does not change the default agent."],
  flows: ["User selects the cardinal agent."],
  verifications: ["test/plugin/plugin-entrypoint.test.mjs"],
}

const map = { version: 1, project: "cardinal", features: [feature] }

test("serializes and parses the compact Feature Map schema", () => {
  const serialized = serializeFeatureMap(map)
  const parsed = parseFeatureMap(serialized)

  assert.match(serialized, /^version: 1$/m)
  assert.match(serialized, /^project: "cardinal"$/m)
  assert.match(serialized, /^features:$/m)
  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.value, map)
})

test("rejects maps without the required top-level fields", () => {
  const missingFeatures = parseFeatureMap('version: 1\nproject: "cardinal"\n')
  const wrongVersion = parseFeatureMap('version: 2\nproject: "cardinal"\nfeatures:\n')

  assert.equal(missingFeatures.ok, false)
  assert.equal(missingFeatures.error.code, "INVALID_FEATURE_MAP")
  assert.equal(wrongVersion.ok, false)
  assert.equal(wrongVersion.error.code, "INVALID_FEATURE_MAP")
})

test("rejects invalid feature certainty and malformed list values", () => {
  const invalidCertainty = parseFeatureMap(
    serializeFeatureMap({
      ...map,
      features: [{ ...feature, certainty: "guessed" }],
    }),
  )
  const malformedList = parseFeatureMap(
    serializeFeatureMap(map).replace('entrypoints: ["src/index.ts","index.ts"]', "entrypoints: not-a-list"),
  )

  assert.equal(invalidCertainty.ok, false)
  assert.equal(invalidCertainty.error.code, "INVALID_FEATURE_MAP")
  assert.equal(malformedList.ok, false)
  assert.equal(malformedList.error.code, "INVALID_FEATURE_MAP")
})
