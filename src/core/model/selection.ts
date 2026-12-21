import { failure, isNonEmptyString, type Result } from "../result.ts"
import type { ModelDefinition, ModelRegistry } from "./registry.ts"

/**
 * Task needs the runtime resolves models for (PRD §4.6, FR-023).
 * The list is the default set, not a closed enum: a profile may request more.
 */
export const MODEL_TASK_NEEDS = ["interpretation", "execution"] as const
export type ModelTaskNeed = (typeof MODEL_TASK_NEEDS)[number]

export interface ModelSelectionRequest {
  readonly need: string
  readonly requiredCapabilities?: readonly string[]
  readonly preferredModelId?: string
}

export interface ModelSelection {
  readonly need: string
  readonly model: ModelDefinition
}

export interface ModelSelectionGap {
  readonly need: string
  readonly code: string
  readonly message: string
}

/**
 * Explicit outcome of resolving several task needs: each need is either
 * resolved or reported with the registry error that prevented it.
 */
export interface ModelSelectionReport {
  readonly resolved: readonly ModelSelection[]
  readonly unresolved: readonly ModelSelectionGap[]
}

/**
 * Runtime-independent model selection over the shared ModelRegistry.
 * Adapters consume the report and translate it to their own model format.
 */
export class ModelSelector {
  private readonly registry: ModelRegistry

  constructor(registry: ModelRegistry) {
    this.registry = registry
  }

  select(request: ModelSelectionRequest): Result<ModelDefinition> {
    if (!request || !isNonEmptyString(request.need)) {
      return failure("INVALID_ARGUMENT", "Model selection requires a task need.")
    }

    return this.registry.resolve({
      taskType: request.need,
      ...(request.requiredCapabilities === undefined
        ? {}
        : { requiredCapabilities: request.requiredCapabilities }),
      ...(request.preferredModelId === undefined ? {} : { preferredModelId: request.preferredModelId }),
    })
  }

  selectAll(requests: readonly ModelSelectionRequest[]): ModelSelectionReport {
    const resolved: ModelSelection[] = []
    const unresolved: ModelSelectionGap[] = []

    for (const request of requests) {
      const result = this.select(request)
      if (result.ok) resolved.push(Object.freeze({ need: request.need, model: result.value }))
      else {
        unresolved.push(
          Object.freeze({ need: request.need, code: result.error.code, message: result.error.message }),
        )
      }
    }

    return Object.freeze({
      resolved: Object.freeze(resolved),
      unresolved: Object.freeze(unresolved),
    })
  }
}

export function selectedModel(report: ModelSelectionReport, need: string): ModelDefinition | undefined {
  return report.resolved.find((selection) => selection.need === need)?.model
}
