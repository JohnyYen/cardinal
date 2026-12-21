import { isNonEmptyString, success } from "../result.ts"
import {
  WORK_UNIT_OUTCOMES,
  orchestrationFailure,
  type ConsolidationReport,
  type Contradiction,
  type DonePredicateVerifier,
  type OrchestrationResult,
  type PredicateEvaluation,
  type WorkGraph,
  type WorkUnit,
  type WorkUnitIssue,
  type WorkUnitResult,
  type WorkUnitVerification,
} from "./contracts.ts"

const NO_PREDICATE: PredicateEvaluation = Object.freeze({
  satisfied: false,
  reason: "No done-predicate evaluation was provided.",
})

/**
 * Checks a unit result against its required evidence and done predicate.
 * Evidence is matched by required kind; the predicate uses the injected verifier
 * when available, otherwise the evaluation reported with the result.
 */
export function verifyWorkUnitResult(
  unit: WorkUnit,
  result: WorkUnitResult,
  verifier?: DonePredicateVerifier,
): WorkUnitVerification {
  const evidence = result.evidence ?? []
  const missingEvidence = unit.requiredEvidence.filter((required) => !evidence.some((item) => item.kind === required))
  const predicate = (verifier ? verifier(unit, result) : result.donePredicate) ?? NO_PREDICATE
  const normalized: PredicateEvaluation = Object.freeze({
    satisfied: predicate.satisfied === true,
    reason: typeof predicate.reason === "string" ? predicate.reason : "",
  })

  return Object.freeze({
    verified: result.outcome === "completed" && missingEvidence.length === 0 && normalized.satisfied,
    missingEvidence: Object.freeze(missingEvidence),
    predicate: normalized,
  })
}

/**
 * Consolidates agent results: takes the latest attempt per unit, detects
 * contradictions, and gates completion on evidence and done predicates.
 */
export function consolidateWorkGraph(
  graph: WorkGraph,
  results: readonly WorkUnitResult[],
  verifier?: DonePredicateVerifier,
): OrchestrationResult<ConsolidationReport> {
  if (!graph || !Array.isArray(graph.units) || graph.units.length === 0) {
    return orchestrationFailure("INVALID_ARGUMENT", "A work graph with at least one unit is required.")
  }
  if (!Array.isArray(results)) {
    return orchestrationFailure("INVALID_ARGUMENT", "Work-unit results must be a list.")
  }

  const unitById = new Map(graph.units.map((unit) => [unit.id, unit]))
  const issues: WorkUnitIssue[] = []
  const latest = new Map<string, WorkUnitResult>()
  const seenAttempts = new Set<string>()

  for (const result of results) {
    const invalid = validateResult(result)
    if (invalid) return orchestrationFailure("INVALID_ARGUMENT", invalid)
    if (!unitById.has(result.workUnitId)) {
      issues.push(Object.freeze({ workUnitId: result.workUnitId, kind: "unknown-work-unit", detail: "No such unit in the graph." }))
      continue
    }

    const attempt = result.attempt ?? 1
    const attemptKey = `${result.workUnitId}:${attempt}`
    if (seenAttempts.has(attemptKey)) {
      issues.push(
        Object.freeze({
          workUnitId: result.workUnitId,
          kind: "duplicate-attempt",
          detail: `Attempt ${attempt} was reported more than once.`,
        }),
      )
    }
    seenAttempts.add(attemptKey)

    const current = latest.get(result.workUnitId)
    if (!current || (current.attempt ?? 1) <= attempt) latest.set(result.workUnitId, result)
  }

  const verified: string[] = []
  for (const unit of graph.units) {
    const result = latest.get(unit.id)
    if (!result) {
      issues.push(Object.freeze({ workUnitId: unit.id, kind: "missing-result", detail: "No result was recorded." }))
      continue
    }

    let hasIssue = false
    if (result.outcome === "failed") {
      hasIssue = true
      issues.push(Object.freeze({ workUnitId: unit.id, kind: "failed", ...(result.error ? { detail: result.error } : {}) }))
    } else if (result.outcome === "blocked") {
      hasIssue = true
      issues.push(Object.freeze({ workUnitId: unit.id, kind: "blocked", detail: result.summary }))
    } else if (result.outcome === "cancelled") {
      hasIssue = true
      issues.push(Object.freeze({ workUnitId: unit.id, kind: "cancelled", detail: result.summary }))
    }

    if (!isNonEmptyString(result.summary)) {
      hasIssue = true
      issues.push(Object.freeze({ workUnitId: unit.id, kind: "empty-summary", detail: "The result summary is empty." }))
    }

    if (result.outcome === "completed") {
      const verification = verifyWorkUnitResult(unit, result, verifier)
      if (verification.missingEvidence.length > 0) {
        hasIssue = true
        issues.push(
          Object.freeze({
            workUnitId: unit.id,
            kind: "missing-evidence",
            detail: `Missing evidence: ${verification.missingEvidence.join(", ")}.`,
            missingEvidence: verification.missingEvidence,
          }),
        )
      }
      if (!verification.predicate.satisfied) {
        hasIssue = true
        issues.push(
          Object.freeze({
            workUnitId: unit.id,
            kind: "predicate-not-satisfied",
            detail: verification.predicate.reason,
          }),
        )
      }
      if (!hasIssue && verification.verified) verified.push(unit.id)
    }
  }

  const contradictions = detectContradictions([...latest.values()].filter((result) => result.outcome === "completed"))
  const report: ConsolidationReport = Object.freeze({
    complete: verified.length === graph.units.length && issues.length === 0 && contradictions.length === 0,
    verified: Object.freeze(verified),
    issues: Object.freeze(issues),
    contradictions,
  })
  return success(report)
}

/** Fails unless the consolidation report proves every unit complete. */
export function evaluateCompletion(report: ConsolidationReport): OrchestrationResult<ConsolidationReport> {
  if (!report || typeof report.complete !== "boolean") {
    return orchestrationFailure("INVALID_ARGUMENT", "A consolidation report is required.")
  }
  if (report.complete) return success(report)

  const code = report.contradictions.length
    ? "CONTRADICTION"
    : report.issues.some((issue) => issue.kind === "missing-evidence")
      ? "EVIDENCE_MISSING"
      : report.issues.some((issue) => issue.kind === "predicate-not-satisfied")
        ? "DONE_PREDICATE_UNSATISFIED"
        : "INCOMPLETE_RESULTS"
  return orchestrationFailure(code, "The task is not complete: unresolved results or evidence remain.", report)
}

function detectContradictions(results: readonly WorkUnitResult[]): readonly Contradiction[] {
  const byKey = new Map<string, Map<string, string[]>>()
  for (const result of results) {
    for (const claim of result.claims ?? []) {
      const key = claim.key.trim()
      if (!key) continue
      const values = byKey.get(key) ?? new Map<string, string[]>()
      const units = values.get(claim.value) ?? []
      if (!units.includes(result.workUnitId)) units.push(result.workUnitId)
      values.set(claim.value, units)
      byKey.set(key, values)
    }
  }

  const contradictions: Contradiction[] = []
  for (const [key, values] of byKey) {
    if (values.size <= 1) continue
    const claims = [...values.entries()].flatMap(([value, units]) =>
      units.map((workUnitId) => Object.freeze({ workUnitId, value })),
    )
    contradictions.push(Object.freeze({ key, claims: Object.freeze(claims) }))
  }
  return Object.freeze(contradictions)
}

function validateResult(result: WorkUnitResult): string | undefined {
  if (!result || typeof result !== "object") return "Each result must be an object."
  if (!isNonEmptyString(result.workUnitId)) return "Each result requires a work-unit ID."
  if (!isNonEmptyString(result.agentId)) return "Each result requires an agent ID."
  if (!(WORK_UNIT_OUTCOMES as readonly string[]).includes(result.outcome)) return "Each result requires a valid outcome."
  if (typeof result.summary !== "string") return "Each result requires a summary string."
  if (result.attempt !== undefined && (!Number.isSafeInteger(result.attempt) || result.attempt < 1)) {
    return "A result attempt must be a positive integer."
  }
  if (result.evidence !== undefined) {
    if (!Array.isArray(result.evidence)) return "Evidence must be a list."
    for (const item of result.evidence) {
      if (!item || !isNonEmptyString(item.id) || !isNonEmptyString(item.kind)) {
        return "Each evidence item requires an ID and a kind."
      }
      if ((item.reference !== undefined && typeof item.reference !== "string") || (item.description !== undefined && typeof item.description !== "string")) {
        return "Evidence references and descriptions must be strings."
      }
    }
  }
  if (result.claims !== undefined) {
    if (!Array.isArray(result.claims)) return "Claims must be a list."
    for (const claim of result.claims) {
      if (!claim || !isNonEmptyString(claim.key) || typeof claim.value !== "string") {
        return "Each claim requires a key and a string value."
      }
    }
  }
  if (result.donePredicate !== undefined) {
    if (typeof result.donePredicate.satisfied !== "boolean" || typeof result.donePredicate.reason !== "string") {
      return "A done-predicate evaluation requires a boolean and a reason."
    }
  }
  if (result.error !== undefined && typeof result.error !== "string") return "A result error must be a string."
  return undefined
}
