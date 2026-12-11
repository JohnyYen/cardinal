import {
  SPEC_DOCUMENT_KINDS,
  type SpecDocumentKind,
  type SpecRecord,
  type ValidationIssue,
  type ValidationLevel,
  type ValidationReport,
} from "./contracts.ts"
import { REQUIRED_PHASES_SECTIONS, REQUIRED_SPEC_SECTIONS } from "./documents.ts"
import { lifecycleFromDirectory } from "./lifecycle.ts"

const BASE_LEVELS: readonly ValidationLevel[] = Object.freeze(["structure", "schema", "lifecycle", "traceability"])

export function validateSpecRecord(record: SpecRecord, level: ValidationLevel = "full"): ValidationReport {
  const issues: ValidationIssue[] = []
  const levels = level === "full" ? BASE_LEVELS : [level]

  for (const current of levels) {
    if (current === "structure") validateStructure(record, issues)
    if (current === "schema") validateSchema(record, issues)
    if (current === "lifecycle") validateLifecycle(record, issues)
    if (current === "traceability") validateTraceability(record, issues)
  }

  return Object.freeze({
    specId: record.id,
    level,
    valid: issues.length === 0,
    issues: Object.freeze(issues),
  })
}

function validateStructure(record: SpecRecord, issues: ValidationIssue[]): void {
  for (const document of SPEC_DOCUMENT_KINDS) {
    if (!record.documents[document]?.content) {
      issues.push(issue("structure", "MISSING_DOCUMENT", `Missing ${document} document.`, document))
    }
  }
  for (const entry of record.extraEntries ?? []) {
    issues.push(issue("structure", "EXTRA_ENTRY", `Unexpected entry '${entry}' in spec directory.`))
  }
}

function validateSchema(record: SpecRecord, issues: ValidationIssue[]): void {
  const spec = record.documents.spec?.content
  const phases = record.documents.phases?.content

  if (spec) {
    for (const section of REQUIRED_SPEC_SECTIONS) {
      if (!spec.includes(section)) issues.push(issue("schema", "MISSING_SECTION", `Missing section '${section}'.`, "spec"))
    }

    const header = spec.split(/\n## /)[0] ?? spec
    if (/^\s*-?\s*Status:\s*/im.test(header)) {
      issues.push(issue("schema", "STATUS_FIELD", "spec.md must not duplicate lifecycle state with a status field.", "spec"))
    }

    const specId = spec.match(/^- Spec ID:\s*(.+)$/m)?.[1]?.trim()
    if (specId !== record.id) {
      issues.push(issue("schema", "ID_MISMATCH", `spec.md declares '${specId ?? "no ID"}' but record is '${record.id}'.`, "spec"))
    }
  }

  if (phases) {
    for (const section of REQUIRED_PHASES_SECTIONS) {
      if (!phases.includes(section)) {
        issues.push(issue("schema", "MISSING_SECTION", `Missing section '${section}'.`, "phases"))
      }
    }
  }
}

function validateLifecycle(record: SpecRecord, issues: ValidationIssue[]): void {
  const parts = record.directory.replace(/\\/g, "/").replace(/\/+$/, "").split("/")
  const lifecycleDirectory = parts[parts.length - 2]
  const specDirectory = parts[parts.length - 1]
  const expected = lifecycleFromDirectory(lifecycleDirectory)

  if (!expected || expected !== record.lifecycle) {
    issues.push(
      issue(
        "lifecycle",
        "LIFECYCLE_MISMATCH",
        `Directory '${record.directory}' does not match lifecycle '${record.lifecycle}'.`,
      ),
    )
  }
  if (specDirectory !== record.id) {
    issues.push(issue("lifecycle", "ID_MISMATCH", `Directory name '${specDirectory}' does not match spec '${record.id}'.`))
  }
}

function validateTraceability(record: SpecRecord, issues: ValidationIssue[]): void {
  const spec = record.documents.spec?.content
  const phases = record.documents.phases?.content
  if (!spec || !phases) return

  const requirementIds = [...new Set(spec.match(/\b(?:FR|NFR|BR|AC)-\d{3}\b/g) ?? [])]
  const traceability = spec.split(/^## Traceability$/m)[1]?.split(/^## /m)[0] ?? ""

  for (const id of requirementIds) {
    if (!phases.includes(id)) {
      issues.push(issue("traceability", "MISSING_TRACE_LINK", `Requirement '${id}' has no phase reference.`, "phases"))
    }
    if (!traceability.includes(id)) {
      issues.push(issue("traceability", "MISSING_TRACE_LINK", `Requirement '${id}' is absent from the traceability table.`, "spec"))
    }
  }
}

function issue(
  level: ValidationLevel,
  code: string,
  message: string,
  document?: SpecDocumentKind,
): ValidationIssue {
  return { level, code, message, ...(document ? { document } : {}) }
}
