import assert from "node:assert/strict"
import test from "node:test"
import { SPEC_DIRECTORIES } from "../../src/core/spec/contracts.ts"
import {
  canTransition,
  directoryForLifecycle,
  isRollback,
  lifecycleFromDirectory,
  validateLifecycleTransition,
} from "../../src/core/spec/lifecycle.ts"

test("maps only the four spec lifecycle directories", () => {
  for (const [lifecycle, directory] of Object.entries(SPEC_DIRECTORIES)) {
    assert.equal(lifecycleFromDirectory(directory), lifecycle)
    assert.equal(directoryForLifecycle(lifecycle), directory)
  }
  assert.equal(lifecycleFromDirectory("05-archive"), undefined)
})

test("allows normal transitions and the two controlled rollbacks only", () => {
  assert.equal(canTransition("new", "specifying"), true)
  assert.equal(canTransition("specifying", "in_progress"), true)
  assert.equal(canTransition("in_progress", "integrated"), true)
  assert.equal(canTransition("specifying", "new"), true)
  assert.equal(canTransition("in_progress", "specifying"), true)

  assert.equal(canTransition("new", "in_progress"), false)
  assert.equal(canTransition("new", "integrated"), false)
  assert.equal(canTransition("specifying", "integrated"), false)
  assert.equal(canTransition("integrated", "in_progress"), false)
  assert.equal(canTransition("integrated", "new"), false)
})

test("distinguishes rollbacks from forward transitions", () => {
  assert.equal(isRollback("specifying", "new"), true)
  assert.equal(isRollback("in_progress", "specifying"), true)
  assert.equal(isRollback("new", "specifying"), false)
  assert.equal(isRollback("in_progress", "integrated"), false)
})

test("requires a reason and the expected current state for a rollback", () => {
  const missingReason = validateLifecycleTransition({
    from: "specifying",
    to: "new",
    expectedCurrent: "specifying",
    reason: "  ",
  })
  assert.equal(missingReason.success, false)
  assert.equal(missingReason.error.code, "INVALID_TRANSITION")

  const staleState = validateLifecycleTransition({
    from: "specifying",
    to: "new",
    expectedCurrent: "in_progress",
    reason: "Scope reduced",
  })
  assert.equal(staleState.success, false)
  assert.equal(staleState.error.code, "LIFECYCLE_CONFLICT")

  const valid = validateLifecycleTransition({
    from: "specifying",
    to: "new",
    expectedCurrent: "specifying",
    reason: "Scope reduced",
  })
  assert.equal(valid.success, true)
  assert.equal(valid.data.rollback, true)
})

test("rejects arbitrary jumps and reopening an integrated spec", () => {
  const jump = validateLifecycleTransition({ from: "new", to: "in_progress" })
  assert.equal(jump.success, false)
  assert.equal(jump.error.code, "INVALID_TRANSITION")

  const reopened = validateLifecycleTransition({ from: "integrated", to: "in_progress" })
  assert.equal(reopened.success, false)
  assert.equal(reopened.error.code, "INVALID_TRANSITION")
})
