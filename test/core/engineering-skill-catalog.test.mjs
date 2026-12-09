import assert from "node:assert/strict"
import test from "node:test"
import { createEngineeringSkillRegistry } from "../../src/core/skills/catalog.ts"

test("built-in catalog resolves a change-impact intent to prerequisite Skills", () => {
  const registry = createEngineeringSkillRegistry()
  assert.equal(registry.ok, true)

  const result = registry.value.resolve({ profileId: "engineering", intentTags: ["change-impact"] })

  assert.equal(result.ok, true)
  assert.deepEqual(result.value.map((entry) => entry.id), ["how", "blast-radius"])
})
