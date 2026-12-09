import { failure, isNonEmptyString, isStringList, success, type Result } from "../result.ts"

export interface ModelDefinition {
  readonly id: string
  readonly providerId: string
  readonly taskTypes: readonly string[]
  readonly capabilities: readonly string[]
}

export interface ModelRequirements {
  readonly taskType: string
  readonly requiredCapabilities?: readonly string[]
  readonly preferredModelId?: string
}

export class ModelRegistry {
  private readonly models = new Map<string, ModelDefinition>()

  register(model: ModelDefinition): Result<ModelDefinition> {
    if (
      !model ||
      !isNonEmptyString(model.id) ||
      !isNonEmptyString(model.providerId) ||
      !isStringList(model.taskTypes) ||
      model.taskTypes.length === 0 ||
      !isStringList(model.capabilities)
    ) {
      return failure("INVALID_ARGUMENT", "Model requires an ID, provider, task types, and capabilities.")
    }

    if (this.models.has(model.id)) {
      return failure("DUPLICATE_ID", `Model '${model.id}' is already registered.`)
    }

    const stored = Object.freeze({
      ...model,
      taskTypes: Object.freeze([...model.taskTypes]),
      capabilities: Object.freeze([...model.capabilities]),
    })
    this.models.set(stored.id, stored)
    return success(stored)
  }

  get(modelId: string): ModelDefinition | undefined {
    return this.models.get(modelId)
  }

  list(): readonly ModelDefinition[] {
    return Object.freeze([...this.models.values()])
  }

  resolve(requirements: ModelRequirements): Result<ModelDefinition> {
    if (
      !requirements ||
      !isNonEmptyString(requirements.taskType) ||
      (requirements.requiredCapabilities !== undefined && !isStringList(requirements.requiredCapabilities))
    ) {
      return failure("INVALID_ARGUMENT", "Model resolution requires a task type and valid capabilities.")
    }

    const requiredCapabilities = requirements.requiredCapabilities ?? []
    const candidates = [...this.models.values()].filter(
      (model) =>
        model.taskTypes.includes(requirements.taskType) &&
        requiredCapabilities.every((capability) => model.capabilities.includes(capability)),
    )

    if (requirements.preferredModelId) {
      const preferred = candidates.find((model) => model.id === requirements.preferredModelId)
      if (preferred) return success(preferred)
      return failure(
        "MODEL_NOT_FOUND",
        `Preferred model '${requirements.preferredModelId}' does not satisfy the requested task and capabilities.`,
      )
    }

    if (candidates.length === 0) {
      return failure("MODEL_NOT_FOUND", `No model satisfies task '${requirements.taskType}'.`)
    }
    if (candidates.length > 1) {
      return failure("AMBIGUOUS_MATCH", `More than one model satisfies task '${requirements.taskType}'.`)
    }

    return success(candidates[0])
  }
}
