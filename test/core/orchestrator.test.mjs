import assert from "node:assert/strict"
import test from "node:test"
import { Orchestrator } from "../../src/core/orchestration/orchestrator.ts"

const generalist = { id: "generalist", capabilities: [] }
const request = { id: "request-1", goal: "Fix a typo", complexity: "low" }

const completed = (workUnitId, extra = {}) => ({
  workUnitId,
  agentId: "generalist",
  outcome: "completed",
  summary: "work complete",
  evidence: [{ id: "evidence-1", kind: "verification-report", reference: "npm test" }],
  donePredicate: { satisfied: true, reason: "verified" },
  ...extra,
})

const failed = (workUnitId, attempt) => ({
  workUnitId,
  agentId: "generalist",
  outcome: "failed",
  summary: "attempt failed",
  attempt,
  error: "timeout",
})

test("plans, authorizes, dispatches, and completes through the facade", async () => {
  const orchestrator = new Orchestrator({ agents: [generalist] })

  const planned = orchestrator.plan(request)
  assert.equal(planned.ok, true)
  assert.deepEqual(orchestrator.ready().map((unit) => unit.id), ["deliver"])

  const authorized = await orchestrator.authorize("operation-1")
  assert.equal(authorized.ok, true)
  assert.equal(authorized.value.allowed, true)

  orchestrator.markRunning("deliver")
  assert.deepEqual(orchestrator.ready(), [])

  const submitted = orchestrator.submit(completed("deliver"))
  assert.equal(submitted.ok, true)

  const completion = orchestrator.complete()
  assert.equal(completion.ok, true)
  assert.deepEqual(completion.value.verified, ["deliver"])
})

test("escalates after the third failure for the same problem", () => {
  const orchestrator = new Orchestrator({ agents: [generalist] })
  orchestrator.plan(request)

  const first = orchestrator.submit(failed("deliver", 1))
  const second = orchestrator.submit(failed("deliver", 2))
  const third = orchestrator.submit(failed("deliver", 3))

  assert.equal(first.value.action, "retry")
  assert.equal(second.value.action, "retry")
  assert.equal(third.value.action, "escalate")
  assert.equal(orchestrator.attempts("deliver"), 3)
})

test("requires approval when the graph is risky and no policy is configured", async () => {
  const orchestrator = new Orchestrator({ agents: [generalist] })
  orchestrator.plan({
    id: "request-2",
    goal: "Delete production data",
    complexity: "low",
    risks: [{ description: "Irreversible data loss", severity: "high", reversible: false }],
  })

  const authorized = await orchestrator.authorize("operation-2")

  assert.equal(authorized.ok, false)
  assert.equal(authorized.error.code, "APPROVAL_REQUIRED")
  assert.equal(orchestrator.isAuthorized(), false)
})

test("authorizes a risky graph through the policy port", async () => {
  const orchestrator = new Orchestrator({
    agents: [generalist],
    policy: { evaluate: async () => ({ outcome: "allow", reason: "human approved" }) },
  })
  orchestrator.plan({
    id: "request-3",
    goal: "Delete production data",
    complexity: "low",
    risks: [{ description: "Irreversible data loss", severity: "high", reversible: false }],
  })

  const authorized = await orchestrator.authorize("operation-3")

  assert.equal(authorized.ok, true)
  assert.equal(authorized.value.allowed, true)
  assert.equal(orchestrator.isAuthorized(), true)
})

test("saves an Execution State snapshot through the configured port", async () => {
  const snapshots = new Map()
  const executionState = {
    read: async (executionId) => snapshots.get(executionId),
    write: async (snapshot) => {
      snapshots.set(snapshot.id, snapshot)
    },
    append: async () => {},
    list: async () => [],
  }
  const orchestrator = new Orchestrator({ agents: [generalist], executionState })
  orchestrator.plan(request)

  const saved = await orchestrator.save("in_progress", "execution-9")

  assert.equal(saved.ok, true)
  assert.equal(snapshots.get("execution-9").objective, "Fix a typo")
  assert.equal(snapshots.get("execution-9").workUnits[0].status, "ready")
})

test("reports a missing Execution State port instead of pretending to persist", async () => {
  const orchestrator = new Orchestrator({ agents: [generalist] })
  orchestrator.plan(request)

  const saved = await orchestrator.save("in_progress")

  assert.equal(saved.ok, false)
  assert.equal(saved.error.code, "INVALID_ARGUMENT")
})

test("marks downstream units blocked when a dependency fails", () => {
  const orchestrator = new Orchestrator({ agents: [generalist] })
  orchestrator.plan({
    id: "request-4",
    goal: "Ship two steps",
    workUnits: [
      {
        id: "first",
        objective: "First",
        requiredCapabilities: [],
        expectedResult: "First result",
        donePredicate: "First verified",
      },
      {
        id: "second",
        objective: "Second",
        requiredCapabilities: [],
        dependencies: ["first"],
        expectedResult: "Second result",
        donePredicate: "Second verified",
      },
    ],
  })

  orchestrator.submit(failed("first", 1))
  const snapshot = orchestrator.snapshot("in_progress", "execution-4")

  assert.equal(snapshot.ok, true)
  assert.deepEqual(
    snapshot.value.workUnits.map((unit) => unit.status),
    ["failed", "blocked"],
  )
})

test("rejects a result with an unknown outcome", () => {
  const orchestrator = new Orchestrator({ agents: [generalist] })
  orchestrator.plan(request)

  const submitted = orchestrator.submit({
    workUnitId: "deliver",
    agentId: "generalist",
    outcome: "exploded",
    summary: "not a valid outcome",
  })

  assert.equal(submitted.ok, false)
  assert.equal(submitted.error.code, "INVALID_ARGUMENT")
})

test("rejects results before planning or for unknown units", () => {
  const orchestrator = new Orchestrator({ agents: [generalist] })

  const beforePlan = orchestrator.submit(completed("deliver"))
  orchestrator.plan(request)
  const unknownUnit = orchestrator.submit(completed("missing"))

  assert.equal(beforePlan.ok, false)
  assert.equal(beforePlan.error.code, "INVALID_ARGUMENT")
  assert.equal(unknownUnit.ok, false)
  assert.equal(unknownUnit.error.code, "NOT_FOUND")
})
