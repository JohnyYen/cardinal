import assert from "node:assert/strict"
import test from "node:test"
import { DEFAULT_MAX_ATTEMPTS } from "../../src/core/orchestration/contracts.ts"
import { RetryTracker, retryDecision } from "../../src/core/orchestration/retry.ts"

test("the initial retry cap is three attempts", () => {
  assert.equal(DEFAULT_MAX_ATTEMPTS, 3)
})

test("retries twice and escalates on the third failure", () => {
  const tracker = new RetryTracker()

  const first = tracker.recordFailure("unit-1")
  const second = tracker.recordFailure("unit-1")
  const third = tracker.recordFailure("unit-1")

  assert.equal(first.ok, true)
  assert.equal(first.value.action, "retry")
  assert.equal(first.value.attempt, 1)
  assert.equal(second.value.action, "retry")
  assert.equal(second.value.attempt, 2)
  assert.equal(third.value.action, "escalate")
  assert.equal(third.value.attempt, 3)
  assert.equal(third.value.escalation, "change-strategy")
  assert.equal(tracker.attempts("unit-1"), 3)
})

test("a success resets the attempt ledger", () => {
  const tracker = new RetryTracker()
  tracker.recordFailure("unit-1")
  tracker.recordFailure("unit-1")
  tracker.recordSuccess("unit-1")

  const next = tracker.recordFailure("unit-1")

  assert.equal(next.value.action, "retry")
  assert.equal(next.value.attempt, 1)
})

test("honors a configured cap and escalation strategy", () => {
  const tracker = new RetryTracker({ maxAttempts: 2, escalation: "request-diagnosis" })

  const first = tracker.recordFailure("unit-1")
  const second = tracker.recordFailure("unit-1")

  assert.equal(first.value.action, "retry")
  assert.equal(second.value.action, "escalate")
  assert.equal(second.value.escalation, "request-diagnosis")
})

test("different problems keep independent attempt counts", () => {
  const tracker = new RetryTracker()
  tracker.recordFailure("unit-a")
  tracker.recordFailure("unit-a")
  tracker.recordFailure("unit-b")

  assert.equal(tracker.attempts("unit-a"), 2)
  assert.equal(tracker.attempts("unit-b"), 1)
})

test("rejects invalid retry inputs", () => {
  const noId = retryDecision("", 1)
  const noAttempt = retryDecision("unit-1", 0)
  const badCap = retryDecision("unit-1", 1, { maxAttempts: 0 })
  const badEscalation = retryDecision("unit-1", 1, { escalation: "panic" })

  assert.equal(noId.ok, false)
  assert.equal(noId.error.code, "INVALID_ARGUMENT")
  assert.equal(noAttempt.ok, false)
  assert.equal(badCap.ok, false)
  assert.equal(badEscalation.ok, false)
})
