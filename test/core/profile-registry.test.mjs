import assert from "node:assert/strict"
import test from "node:test"
import { engineeringProfile, ProfileRegistry } from "../../src/core/profile/registry.ts"

test("registers and activates the Engineering profile", () => {
  const registry = new ProfileRegistry()

  const registered = registry.register(engineeringProfile)
  const activated = registry.activate("engineering")

  assert.equal(registered.ok, true)
  assert.equal(activated.ok, true)
  assert.equal(registry.activeProfile()?.id, "engineering")
})

test("rejects duplicate profile IDs without replacing the original", () => {
  const registry = new ProfileRegistry()
  registry.register(engineeringProfile)

  const duplicate = registry.register({
    ...engineeringProfile,
    name: "Unexpected replacement",
  })

  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, "DUPLICATE_ID")
  assert.equal(registry.get("engineering")?.name, engineeringProfile.name)
})

test("does not change the active profile when activation fails", () => {
  const registry = new ProfileRegistry()
  registry.register(engineeringProfile)
  registry.activate("engineering")

  const missing = registry.activate("founder")

  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, "NOT_FOUND")
  assert.equal(registry.activeProfile()?.id, "engineering")
})
