import type { WorkUnitSnapshot, WorkUnitStatus } from "../execution/snapshot.ts"
import { isNonEmptyString, isStringList, success } from "../result.ts"
import {
  orchestrationFailure,
  type OrchestrationResult,
  type WorkUnit,
  type WorkUnitInput,
} from "./contracts.ts"

/**
 * Validates and freezes a bounded work unit. Every field required by PRD §5.3 is
 * mandatory except the optional list of resolved capability Skills.
 */
export function createWorkUnit(input: WorkUnitInput): OrchestrationResult<WorkUnit> {
  if (
    !input ||
    !isNonEmptyString(input.id) ||
    !isNonEmptyString(input.objective) ||
    !isStringList(input.context) ||
    !isNonEmptyString(input.owner) ||
    !isStringList(input.dependencies) ||
    !isStringList(input.inputs) ||
    !isNonEmptyString(input.expectedResult) ||
    !isNonEmptyString(input.donePredicate) ||
    !isStringList(input.requiredEvidence) ||
    !isStringList(input.constraints) ||
    (input.skills !== undefined && !isStringList(input.skills))
  ) {
    return orchestrationFailure(
      "INVALID_ARGUMENT",
      "A work unit requires an ID, objective, context, owner, dependencies, inputs, expected result, done predicate, evidence, and constraints.",
    )
  }

  const unit: WorkUnit = Object.freeze({
    ...input,
    context: Object.freeze([...input.context]),
    dependencies: Object.freeze([...input.dependencies]),
    inputs: Object.freeze([...input.inputs]),
    requiredEvidence: Object.freeze([...input.requiredEvidence]),
    constraints: Object.freeze([...input.constraints]),
    skills: Object.freeze([...(input.skills ?? [])]),
  })
  return success(unit)
}

/** Projects a work unit into the shared Execution State contract. */
export function toWorkUnitSnapshot(unit: WorkUnit, status: WorkUnitStatus): WorkUnitSnapshot {
  return Object.freeze({
    id: unit.id,
    objective: unit.objective,
    owner: unit.owner,
    dependencies: Object.freeze([...unit.dependencies]),
    inputs: Object.freeze([...unit.inputs]),
    expectedResult: unit.expectedResult,
    donePredicate: unit.donePredicate,
    requiredEvidence: Object.freeze([...unit.requiredEvidence]),
    restrictions: Object.freeze([...unit.constraints]),
    status,
  })
}
