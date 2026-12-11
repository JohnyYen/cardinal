import {
  specFailure,
  specSuccess,
  type SpecMemoryPort,
  type SpecMemoryScope,
  type SpecResult,
} from "./contracts.ts"

export class SpecMemoryCoordinator {
  private readonly memory?: SpecMemoryPort

  constructor(memory?: SpecMemoryPort) {
    this.memory = memory
  }

  async recall(scope: SpecMemoryScope, query: string): Promise<SpecResult<readonly string[]>> {
    const valid = validateScope(scope)
    if (!valid.success) return valid
    if (typeof query !== "string" || !query.trim()) {
      return specFailure("VALIDATION_FAILED", "A recall query is required.")
    }
    if (!this.memory) return specSuccess(Object.freeze([]))
    return this.memory.recall(valid.data, query)
  }

  async propose(scope: SpecMemoryScope, content: string): Promise<SpecResult<void>> {
    const valid = validateScope(scope)
    if (!valid.success) return valid
    if (typeof content !== "string" || !content.trim()) {
      return specFailure("VALIDATION_FAILED", "Proposed memory content is required.")
    }
    if (!this.memory) return specSuccess(undefined)
    return this.memory.propose(valid.data, content)
  }
}

function validateScope(scope: SpecMemoryScope): SpecResult<SpecMemoryScope> {
  if (
    !scope ||
    typeof scope.projectId !== "string" ||
    !scope.projectId.trim() ||
    typeof scope.specId !== "string" ||
    !scope.specId.trim()
  ) {
    return specFailure("VALIDATION_FAILED", "Memory operations require both a project ID and a spec ID.")
  }
  return specSuccess(Object.freeze({ projectId: scope.projectId, specId: scope.specId }))
}
