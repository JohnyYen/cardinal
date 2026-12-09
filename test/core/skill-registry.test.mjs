import assert from "node:assert/strict"
import test from "node:test"
import { SkillRegistry } from "../../src/core/skills/registry.ts"

const skill = (id, intentTags, dependencies = [], profileId = "engineering") => ({
  id,
  profileId,
  intentTags,
  dependencies,
})

test("resolves intent matches with dependencies before dependents", () => {
  const registry = new SkillRegistry()
  registry.register(skill("how", ["code-flow"]))
  registry.register(skill("blast-radius", ["change-impact"], ["how"]))
  registry.register(skill("founder-pricing", ["pricing"], [], "founder"))

  const result = registry.resolve({ profileId: "engineering", intentTags: ["change-impact"] })

  assert.equal(result.ok, true)
  assert.deepEqual(result.value.map((entry) => entry.id), ["how", "blast-radius"])
})

test("does not activate unrelated skills or load the whole catalog by default", () => {
  const registry = new SkillRegistry()
  registry.register(skill("how", ["code-flow"]))
  registry.register(skill("tdd", ["behavior-change"]))

  const result = registry.resolve({ profileId: "engineering", intentTags: [] })

  assert.equal(result.ok, true)
  assert.deepEqual(result.value, [])
})

test("deduplicates already active skills and shared dependencies", () => {
  const registry = new SkillRegistry()
  registry.register(skill("how", ["code-flow"]))
  registry.register(skill("blast-radius", ["impact"], ["how"]))
  registry.register(skill("architect", ["design"], ["how"]))

  const result = registry.resolve({
    profileId: "engineering",
    intentTags: ["impact", "design"],
    activeSkillIds: ["how"],
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.value.map((entry) => entry.id), ["blast-radius", "architect"])
})

test("rejects duplicate Skill IDs", () => {
  const registry = new SkillRegistry()
  registry.register(skill("how", ["code-flow"]))

  const duplicate = registry.register(skill("how", ["another-intent"]))

  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, "DUPLICATE_ID")
})

test("reports missing dependencies and dependency cycles", () => {
  const missingRegistry = new SkillRegistry()
  missingRegistry.register(skill("blast-radius", ["impact"], ["how"]))
  const missing = missingRegistry.resolve({ profileId: "engineering", intentTags: ["impact"] })

  const cycleRegistry = new SkillRegistry()
  cycleRegistry.register(skill("first", ["choose"], ["second"]))
  cycleRegistry.register(skill("second", ["never"], ["first"]))
  const cycle = cycleRegistry.resolve({ profileId: "engineering", intentTags: ["choose"] })

  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, "DEPENDENCY_NOT_FOUND")
  assert.equal(cycle.ok, false)
  assert.equal(cycle.error.code, "DEPENDENCY_CYCLE")
})
