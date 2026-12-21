import assert from "node:assert/strict"
import test from "node:test"
import { analyzeRequest, selectAgent } from "../../src/core/orchestration/analysis.ts"

const agent = (id, capabilities, contextTags = []) => ({ id, capabilities, contextTags })

test("selects agents by capability first and context second", () => {
  const byContext = selectAgent(
    { requiredCapabilities: ["implementation"], context: ["typescript"] },
    [agent("generic", ["implementation"]), agent("ts-specialist", ["implementation"], ["typescript"])],
  )
  const missing = selectAgent({ requiredCapabilities: ["verification"] }, [agent("implementer", ["implementation"])])

  assert.equal(byContext.ok, true)
  assert.equal(byContext.value.agentId, "ts-specialist")
  assert.deepEqual(byContext.value.matchedContext, ["typescript"])
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, "AGENT_NOT_FOUND")
})

test("rejects duplicate agent descriptors", () => {
  const selected = selectAgent({ requiredCapabilities: [] }, [agent("same", []), agent("same", [])])

  assert.equal(selected.ok, false)
  assert.equal(selected.error.code, "DUPLICATE_ID")
})

test("analyzes complexity, ambiguity, context, and capabilities without building a graph", () => {
  const analysis = analyzeRequest({
    id: "request-14",
    goal: "Design a change",
    complexity: "moderate",
    ambiguity: "low",
    context: ["src/core"],
    requestedCapabilities: ["design"],
  })

  assert.equal(analysis.ok, true)
  assert.equal(analysis.value.complexity, "moderate")
  assert.deepEqual(analysis.value.availableContext, ["src/core"])
  assert.deepEqual(analysis.value.requiredCapabilities, ["design"])
  assert.equal(analysis.value.humanIntervention, "none")
})

test("rejects an invalid request before analysis", () => {
  const missingGoal = analyzeRequest({ id: "request-15" })
  const badComplexity = analyzeRequest({ id: "request-16", goal: "Goal", complexity: "enormous" })
  const badRisk = analyzeRequest({ id: "request-17", goal: "Goal", risks: [{ description: "risk", severity: "extreme" }] })

  assert.equal(missingGoal.ok, false)
  assert.equal(missingGoal.error.code, "INVALID_ARGUMENT")
  assert.equal(badComplexity.ok, false)
  assert.equal(badRisk.ok, false)
})
