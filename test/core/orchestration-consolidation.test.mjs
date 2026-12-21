import assert from "node:assert/strict"
import test from "node:test"
import { buildWorkGraph } from "../../src/core/orchestration/graph-builder.ts"
import { consolidateWorkGraph, evaluateCompletion } from "../../src/core/orchestration/consolidation.ts"

const worker = { id: "worker", capabilities: [] }

const unit = (id, extra = {}) => ({
  id,
  objective: `Do ${id}`,
  requiredCapabilities: [],
  expectedResult: `${id} result`,
  donePredicate: `${id} is done`,
  requiredEvidence: ["test-results"],
  ...extra,
})

const graph = (units) => {
  const built = buildWorkGraph({ id: "graph-1", goal: "Goal", workUnits: units }, { agents: [worker] })
  assert.equal(built.ok, true)
  return built.value
}

const completed = (workUnitId, extra = {}) => ({
  workUnitId,
  agentId: "worker",
  outcome: "completed",
  summary: `${workUnitId} complete`,
  evidence: [{ id: `${workUnitId}-evidence`, kind: "test-results", reference: "npm test" }],
  donePredicate: { satisfied: true, reason: "tests pass" },
  ...extra,
})

test("verifies a completed unit with its evidence and done predicate", () => {
  const report = consolidateWorkGraph(graph([unit("a")]), [completed("a")])

  assert.equal(report.ok, true)
  assert.equal(report.value.complete, true)
  assert.deepEqual(report.value.verified, ["a"])
  assert.deepEqual(report.value.issues, [])
  assert.deepEqual(report.value.contradictions, [])
})

test("gates completion on required evidence", () => {
  const report = consolidateWorkGraph(graph([unit("a")]), [completed("a", { evidence: [] })])

  assert.equal(report.value.complete, false)
  const issue = report.value.issues.find((entry) => entry.kind === "missing-evidence")
  assert.deepEqual(issue.missingEvidence, ["test-results"])
})

test("gates completion on the done predicate", () => {
  const report = consolidateWorkGraph(graph([unit("a")]), [
    completed("a", { donePredicate: { satisfied: false, reason: "the behavior is not verified yet" } }),
  ])

  assert.equal(report.value.complete, false)
  const issue = report.value.issues.find((entry) => entry.kind === "predicate-not-satisfied")
  assert.equal(issue.detail, "the behavior is not verified yet")
})

test("requires a predicate evaluation when no verifier is provided", () => {
  const report = consolidateWorkGraph(graph([unit("a")]), [completed("a", { donePredicate: undefined })])

  assert.equal(report.value.complete, false)
  const issue = report.value.issues.find((entry) => entry.kind === "predicate-not-satisfied")
  assert.match(issue.detail, /No done-predicate evaluation/)
})

test("uses an injected predicate verifier", () => {
  const report = consolidateWorkGraph(
    graph([unit("a")]),
    [completed("a", { donePredicate: undefined })],
    () => ({ satisfied: true, reason: "independently verified" }),
  )

  assert.equal(report.value.complete, true)
  assert.deepEqual(report.value.verified, ["a"])
})

test("detects contradictions between agent results", () => {
  const report = consolidateWorkGraph(graph([unit("a"), unit("b")]), [
    completed("a", { claims: [{ key: "api-version", value: "v1" }] }),
    completed("b", { claims: [{ key: "api-version", value: "v2" }] }),
  ])

  assert.equal(report.value.complete, false)
  assert.equal(report.value.contradictions.length, 1)
  assert.equal(report.value.contradictions[0].key, "api-version")
  assert.deepEqual(
    report.value.contradictions[0].claims.map((claim) => claim.workUnitId).sort(),
    ["a", "b"],
  )
})

test("reports failed and missing results as incomplete", () => {
  const report = consolidateWorkGraph(graph([unit("a"), unit("b")]), [
    { workUnitId: "a", agentId: "worker", outcome: "failed", summary: "attempt failed", error: "timeout" },
  ])

  assert.equal(report.value.complete, false)
  assert.ok(report.value.issues.some((entry) => entry.kind === "failed" && entry.workUnitId === "a"))
  assert.ok(report.value.issues.some((entry) => entry.kind === "missing-result" && entry.workUnitId === "b"))
})

test("evaluates the latest attempt instead of flagging a retry as duplicate", () => {
  const report = consolidateWorkGraph(graph([unit("a")]), [
    { workUnitId: "a", agentId: "worker", outcome: "failed", summary: "first attempt failed", attempt: 1 },
    completed("a", { attempt: 2 }),
  ])

  assert.equal(report.value.complete, true)
  assert.deepEqual(report.value.verified, ["a"])
  assert.equal(report.value.issues.some((entry) => entry.kind === "duplicate-attempt"), false)
})

test("flags two results for the same attempt", () => {
  const report = consolidateWorkGraph(graph([unit("a")]), [completed("a"), completed("a")])

  assert.equal(report.value.complete, false)
  assert.ok(report.value.issues.some((entry) => entry.kind === "duplicate-attempt"))
})

test("rejects malformed results instead of silently accepting them", () => {
  const report = consolidateWorkGraph(graph([unit("a")]), [
    { workUnitId: "a", agentId: "worker", outcome: "completed", summary: "done", evidence: [{ id: "e1" }] },
  ])

  assert.equal(report.ok, false)
  assert.equal(report.error.code, "INVALID_ARGUMENT")
})

test("evaluateCompletion returns a typed blocking code with the report", () => {
  const missingEvidence = consolidateWorkGraph(graph([unit("a")]), [completed("a", { evidence: [] })])
  const contradiction = consolidateWorkGraph(graph([unit("a"), unit("b")]), [
    completed("a", { claims: [{ key: "version", value: "1" }] }),
    completed("b", { claims: [{ key: "version", value: "2" }] }),
  ])

  const evidenceResult = evaluateCompletion(missingEvidence.value)
  const contradictionResult = evaluateCompletion(contradiction.value)

  assert.equal(evidenceResult.ok, false)
  assert.equal(evidenceResult.error.code, "EVIDENCE_MISSING")
  assert.equal(contradictionResult.ok, false)
  assert.equal(contradictionResult.error.code, "CONTRADICTION")
})

test("evaluateCompletion passes a fully verified report", () => {
  const report = consolidateWorkGraph(graph([unit("a")]), [completed("a")])
  const completion = evaluateCompletion(report.value)

  assert.equal(completion.ok, true)
  assert.equal(completion.value.complete, true)
})
