import {
  specFailure,
  type CreateSpecInput,
  type SpecData,
  type SpecFilter,
  type SpecResult,
  type SpecSummary,
  type TransitionResultData,
  type TransitionSpecInput,
  type ValidationLevel,
  type ValidationReport,
} from "./contracts.ts"
import type { SpecManager } from "./manager.ts"

export type SpecCommandRequest =
  | { readonly action: "create"; readonly input: CreateSpecInput }
  | { readonly action: "get"; readonly specId: string }
  | { readonly action: "list"; readonly filter?: SpecFilter }
  | { readonly action: "validate"; readonly specId: string; readonly level?: ValidationLevel }
  | { readonly action: "transition"; readonly input: TransitionSpecInput }

export type SpecCommandData = SpecData | readonly SpecSummary[] | ValidationReport | TransitionResultData

export interface SpecCommandPort {
  execute(request: SpecCommandRequest): Promise<SpecResult<SpecCommandData>>
}

export class SpecCommandService implements SpecCommandPort {
  private readonly manager: SpecManager

  constructor(manager: SpecManager) {
    this.manager = manager
  }

  async execute(request: SpecCommandRequest): Promise<SpecResult<SpecCommandData>> {
    const action = (request as { action?: unknown } | undefined)?.action

    switch (action) {
      case "create": {
        const input = (request as { input?: CreateSpecInput }).input
        if (!input) return specFailure("VALIDATION_FAILED", "A create input is required.")
        return this.manager.create(input)
      }
      case "get": {
        const specId = (request as { specId?: string }).specId
        if (!specId) return specFailure("VALIDATION_FAILED", "A spec ID is required.")
        return this.manager.get(specId)
      }
      case "list":
        return this.manager.list((request as { filter?: SpecFilter }).filter)
      case "validate": {
        const { specId, level } = request as { specId?: string; level?: ValidationLevel }
        if (!specId) return specFailure("VALIDATION_FAILED", "A spec ID is required.")
        return this.manager.validate(specId, level)
      }
      case "transition": {
        const input = (request as { input?: TransitionSpecInput }).input
        if (!input) return specFailure("VALIDATION_FAILED", "A transition input is required.")
        return this.manager.transition(input)
      }
      default:
        return specFailure("VALIDATION_FAILED", `Unknown spec command '${String(action)}'.`)
    }
  }
}
