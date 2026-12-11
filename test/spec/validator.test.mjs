import assert from "node:assert/strict"
import test from "node:test"
import { createInitialDocuments } from "../../src/core/spec/documents.ts"
import { validateSpecRecord } from "../../src/core/spec/validator.ts"

const initial = createInitialDocuments(
  {
    id: "demo-change",
    title: "Demo change",
    description: "A bounded change used to verify the Spec Manager.",
    actor: "tester",
  },
  new Date("2026-01-02T03:04:05.000Z"),
)

const record = (overrides = {}) => ({
  id: "demo-change",
  lifecycle: "new",
  directory: "specs/01-new/demo-change",
  documents: {
    spec: { content: initial.spec, hash: "spec-hash" },
    phases: { content: initial.phases, hash: "phases-hash" },
  },
  extraEntries: [],
  ...overrides,
})

const issueCodes = (report) => report.issues.map((issue) => issue.code)

test("initial two-document spec passes full validation", () => {
  const report = validateSpecRecord(record(), "full")

  assert.equal(report.valid, true)
  assert.deepEqual(report.issues, [])
})

test("structure validation rejects extra entries and missing documents", () => {
  const extra = validateSpecRecord(record({ extraEntries: ["notes.md"] }), "structure")
  assert.equal(extra.valid, false)
  assert.ok(issueCodes(extra).includes("EXTRA_ENTRY"))

  const missing = validateSpecRecord(
    record({
      documents: {
        spec: { content: initial.spec, hash: "spec-hash" },
        phases: undefined,
      },
    }),
    "structure",
  )
  assert.equal(missing.valid, false)
  assert.ok(issueCodes(missing).includes("MISSING_DOCUMENT"))
})

test("schema validation requires the PRD document sections and forbids a status field", () => {
  const withoutDesign = initial.spec.replace("## Technical Design", "## Design Notes")
  const missingSection = validateSpecRecord(
    record({
      documents: {
        spec: { content: withoutDesign, hash: "spec-hash" },
        phases: { content: initial.phases, hash: "phases-hash" },
      },
    }),
    "schema",
  )
  assert.equal(missingSection.valid, false)
  assert.ok(issueCodes(missingSection).includes("MISSING_SECTION"))

  const withStatus = initial.spec.replace("- Spec ID: demo-change", "- Spec ID: demo-change\n- Status: new")
  const statusField = validateSpecRecord(
    record({
      documents: {
        spec: { content: withStatus, hash: "spec-hash" },
        phases: { content: initial.phases, hash: "phases-hash" },
      },
    }),
    "schema",
  )
  assert.equal(statusField.valid, false)
  assert.ok(issueCodes(statusField).includes("STATUS_FIELD"))
})

test("lifecycle validation derives state from the directory", () => {
  const report = validateSpecRecord(
    record({ lifecycle: "new", directory: "specs/02-specifying/demo-change" }),
    "lifecycle",
  )

  assert.equal(report.valid, false)
  assert.ok(issueCodes(report).includes("LIFECYCLE_MISMATCH"))
})

test("traceability requires each requirement to be linked to a phase and evidence", () => {
  const linkedSpec = initial.spec
    .replace("## Functional Requirements\n", "## Functional Requirements\n- FR-001: The operation must be verifiable.\n")
    .replace(
      "| Requirement | Phase | Code | Test | Commit/Evidence |",
      "| Requirement | Phase | Code | Test | Commit/Evidence |\n| --- | --- | --- | --- | --- |\n| FR-001 | Phase 1 | src/core/spec/manager.ts | test/spec/manager.test.mjs | 0123456 |",
    )
  const linkedPhases = initial.phases.replace("## Phase 1", "## Phase 1\n\n- Requirement coverage: FR-001")

  const linked = validateSpecRecord(
    record({
      documents: {
        spec: { content: linkedSpec, hash: "spec-hash" },
        phases: { content: linkedPhases, hash: "phases-hash" },
      },
    }),
    "traceability",
  )
  assert.equal(linked.valid, true)

  const unlinked = validateSpecRecord(
    record({
      documents: {
        spec: { content: linkedSpec, hash: "spec-hash" },
        phases: { content: initial.phases, hash: "phases-hash" },
      },
    }),
    "traceability",
  )
  assert.equal(unlinked.valid, false)
  assert.ok(issueCodes(unlinked).includes("MISSING_TRACE_LINK"))
})

test("validation is read-only", () => {
  const candidate = record()
  const before = JSON.stringify(candidate)

  validateSpecRecord(candidate, "full")

  assert.equal(JSON.stringify(candidate), before)
})
