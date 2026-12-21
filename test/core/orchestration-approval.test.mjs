import assert from "node:assert/strict"
import test from "node:test"
import { checkExecutionApproval, checkWorkUnitApproval } from "../../src/core/orchestration/approval.ts"
import { buildWorkGraph } from "../../src/core/orchestration/graph-builder.ts"

const graph = () => {
  const built = buildWorkGraph(
    { id: "graph-1", goal: "Ship a change", complexity: "low" },
    { agents: [{ id: "worker", capabilities: [] }] },
  )
  assert.equal(built.ok, true)
  return built.value
}

const policy = (outcome, reason = "policy reason") => ({ evaluate: async () => ({ outcome, reason }) })

test("allows an execution when the policy allows it", async () => {
  const check = await checkExecutionApproval(policy("allow"), graph(), "operation-1")

  assert.equal(check.ok, true)
  assert.equal(check.value.allowed, true)
  assert.equal(check.value.approvalRequired, false)
})

test("surfaces approval_required without treating it as a denial", async () => {
  const check = await checkExecutionApproval(policy("approval_required", "needs a human"), graph(), "operation-1")

  assert.equal(check.ok, true)
  assert.equal(check.value.allowed, false)
  assert.equal(check.value.approvalRequired, true)
  assert.equal(check.value.decision.reason, "needs a human")
})

test("fails when the policy denies the execution", async () => {
  const check = await checkExecutionApproval(policy("deny", "not permitted"), graph(), "operation-1")

  assert.equal(check.ok, false)
  assert.equal(check.error.code, "APPROVAL_DENIED")
  assert.match(check.error.message, /not permitted/)
})

test("passes the graph analysis to the policy request", async () => {
  const captured = []
  const capturing = {
    evaluate: async (request) => {
      captured.push(request)
      return { outcome: "allow", reason: "captured" }
    },
  }

  await checkExecutionApproval(capturing, graph(), "operation-2")

  assert.equal(captured.length, 1)
  assert.equal(captured[0].operationId, "operation-2")
  assert.equal(captured[0].action, "orchestration.execute")
  assert.equal(captured[0].resource, "graph-1")
  assert.equal(captured[0].context.goal, "Ship a change")
  assert.deepEqual(captured[0].context.units, ["deliver"])
})

test("evaluates work-unit approval with the unit as the resource", async () => {
  const captured = []
  const capturing = {
    evaluate: async (request) => {
      captured.push(request)
      return { outcome: "approval_required", reason: "high risk" }
    },
  }
  const workGraph = graph()

  const check = await checkWorkUnitApproval(capturing, workGraph, workGraph.units[0], "operation-3")

  assert.equal(check.ok, true)
  assert.equal(check.value.approvalRequired, true)
  assert.equal(captured[0].action, "orchestration.work-unit")
  assert.equal(captured[0].resource, "deliver")
  assert.equal(captured[0].context.objective, "Ship a change")
})

test("rejects a missing or malformed policy port", async () => {
  const check = await checkExecutionApproval({}, graph(), "operation-4")

  assert.equal(check.ok, false)
  assert.equal(check.error.code, "INVALID_ARGUMENT")
})
