import {
  MEMORY_SCOPES,
  memoryFailure,
  memorySuccess,
  type MemoryIdentity,
  type MemoryPromotionProposal,
  type MemoryProviderPort,
  type MemoryQuery,
  type MemoryRecord,
  type MemoryRecordInput,
  type MemoryResult,
  type MemoryScope,
} from "./contracts.ts"

const PROMOTION_ORDER: readonly MemoryScope[] = Object.freeze(["spec", "project", "global"])

export class MemoryManager {
  private readonly provider?: MemoryProviderPort

  constructor(provider?: MemoryProviderPort) {
    this.provider = provider
  }

  async recall(query: MemoryQuery): Promise<MemoryResult<readonly MemoryRecord[]>> {
    const valid = validateQuery(query)
    if (!valid.ok) return valid
    if (!this.provider) return memorySuccess(Object.freeze([]))

    const recalled = await this.provider.recall(valid.value)
    if (!recalled.ok) return recalled
    return memorySuccess(Object.freeze(recalled.value.filter((record) => isVisibleTo(record, valid.value))))
  }

  async remember(input: MemoryRecordInput): Promise<MemoryResult<MemoryRecord>> {
    const valid = validateInput(input)
    if (!valid.ok) return valid
    if (valid.value.scope === "global") {
      return memoryFailure("APPROVAL_REQUIRED", "Global memory changes require an explicit promotion approval.")
    }
    if (!this.provider) {
      return memoryFailure("PROVIDER_UNAVAILABLE", "No durable memory provider is configured.")
    }
    return this.provider.store(valid.value)
  }

  async proposePromotion(
    record: MemoryRecord,
    targetScope: MemoryScope,
    reason: string,
  ): Promise<MemoryResult<MemoryPromotionProposal>> {
    if (!record || !isScope(record.scope) || !isScope(targetScope)) {
      return memoryFailure("INVALID_SCOPE", "A memory record and target scope are required.")
    }
    if (typeof reason !== "string" || !reason.trim()) {
      return memoryFailure("INVALID_ARGUMENT", "A promotion reason is required.")
    }

    const from = PROMOTION_ORDER.indexOf(record.scope)
    const to = PROMOTION_ORDER.indexOf(targetScope)
    if (to !== from + 1) {
      return memoryFailure("PROMOTION_NOT_ALLOWED", "Memory promotion must advance one scope at a time.")
    }

    return memorySuccess(
      Object.freeze({
        record,
        targetScope,
        reason: reason.trim(),
        requiresApproval: targetScope === "global",
      }),
    )
  }
}

function validateQuery(query: MemoryQuery): MemoryResult<MemoryQuery> {
  if (!query || !isScope(query.scope)) return memoryFailure("INVALID_SCOPE", "A valid memory scope is required.")
  if (typeof query.text !== "string" || !query.text.trim()) {
    return memoryFailure("INVALID_ARGUMENT", "A memory search text is required.")
  }
  if (query.limit !== undefined && (!Number.isSafeInteger(query.limit) || query.limit < 1)) {
    return memoryFailure("INVALID_ARGUMENT", "The memory search limit must be a positive integer.")
  }

  const identity = validateIdentity(query.scope, query.projectId, query.specId)
  if (!identity.ok) return identity
  return memorySuccess(
    Object.freeze({
      scope: query.scope,
      text: query.text,
      ...identity.value,
      ...(query.limit === undefined ? {} : { limit: query.limit }),
    }),
  )
}

function validateInput(input: MemoryRecordInput): MemoryResult<MemoryRecordInput> {
  if (!input || !isScope(input.scope)) return memoryFailure("INVALID_SCOPE", "A valid memory scope is required.")
  if (typeof input.title !== "string" || !input.title.trim()) {
    return memoryFailure("INVALID_ARGUMENT", "A memory title is required.")
  }
  if (typeof input.content !== "string" || !input.content.trim()) {
    return memoryFailure("INVALID_ARGUMENT", "Memory content is required.")
  }
  if (input.type !== undefined && typeof input.type !== "string") {
    return memoryFailure("INVALID_ARGUMENT", "The memory type must be a string.")
  }
  if (input.tags !== undefined && (!Array.isArray(input.tags) || input.tags.some((tag) => typeof tag !== "string" || !tag.trim()))) {
    return memoryFailure("INVALID_ARGUMENT", "Memory tags must be a list of non-empty strings.")
  }

  const identity = validateIdentity(input.scope, input.projectId, input.specId)
  if (!identity.ok) return identity
  return memorySuccess(
    Object.freeze({
      scope: input.scope,
      title: input.title,
      content: input.content,
      ...identity.value,
      ...(input.type === undefined ? {} : { type: input.type }),
      ...(input.tags === undefined ? {} : { tags: Object.freeze([...input.tags]) }),
    }),
  )
}

function validateIdentity(scope: MemoryScope, projectId?: string, specId?: string): MemoryResult<MemoryIdentity> {
  if (scope === "global") {
    if (projectId !== undefined || specId !== undefined) {
      return memoryFailure("INVALID_SCOPE", "Global memory cannot be bound to a project or spec.")
    }
    return memorySuccess(Object.freeze({}))
  }
  if (typeof projectId !== "string" || !projectId.trim()) {
    return memoryFailure("INVALID_SCOPE", "Project and spec memory require a project ID.")
  }
  if (scope === "project") {
    if (specId !== undefined) return memoryFailure("INVALID_SCOPE", "Project memory cannot be bound to a spec.")
    return memorySuccess(Object.freeze({ projectId }))
  }
  if (typeof specId !== "string" || !specId.trim()) {
    return memoryFailure("INVALID_SCOPE", "Spec memory requires a spec ID.")
  }
  return memorySuccess(Object.freeze({ projectId, specId }))
}

function isVisibleTo(record: MemoryRecord, query: MemoryQuery): boolean {
  if (record.scope === "global") return true
  if (query.scope === "global") return false
  if (record.projectId !== query.projectId) return false
  if (record.scope === "project") return true
  return record.scope === "spec" && query.scope === "spec" && record.specId === query.specId
}

function isScope(value: unknown): value is MemoryScope {
  return typeof value === "string" && (MEMORY_SCOPES as readonly string[]).includes(value)
}
