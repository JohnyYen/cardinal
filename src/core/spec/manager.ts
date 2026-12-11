import {
  SPEC_DOCUMENT_KINDS,
  specFailure,
  specSuccess,
  type CreateSpecInput,
  type GitIntegrationEvidence,
  type GitIntegrationPort,
  type ReconciliationIssue,
  type ReconciliationResult,
  type SpecClock,
  type SpecData,
  type SpecEventPort,
  type SpecFileStore,
  type SpecFilter,
  type SpecLifecycle,
  type SpecOperationEventType,
  type SpecOperationIdGenerator,
  type SpecResult,
  type SpecSummary,
  type TransitionResultData,
  type TransitionSpecInput,
  type UpdateSpecInput,
  type ValidationLevel,
  type ValidationReport,
} from "./contracts.ts"
import { createInitialDocuments, parseSpecTitle } from "./documents.ts"
import { isSpecLifecycle, validateLifecycleTransition } from "./lifecycle.ts"
import { validateSpecRecord } from "./validator.ts"

export interface GitIntegrationContext {
  readonly repositoryRoot: string
  readonly targetBranch: string
  readonly strategy: "merge" | "squash"
}

export interface SpecManagerDependencies {
  readonly store: SpecFileStore
  readonly events: SpecEventPort
  readonly git: GitIntegrationPort
  readonly gitContext?: GitIntegrationContext
  readonly clock?: SpecClock
  readonly operationIds?: SpecOperationIdGenerator
}

export interface SpecManager {
  create(input: CreateSpecInput): Promise<SpecResult<SpecData>>
  get(specId: string): Promise<SpecResult<SpecData>>
  list(filter?: SpecFilter): Promise<SpecResult<readonly SpecSummary[]>>
  update(input: UpdateSpecInput): Promise<SpecResult<SpecData>>
  transition(input: TransitionSpecInput): Promise<SpecResult<TransitionResultData>>
  validate(specId: string, level?: ValidationLevel): Promise<SpecResult<ValidationReport>>
  reconcile(): Promise<SpecResult<ReconciliationResult>>
}

const VALIDATION_LEVELS: readonly ValidationLevel[] = Object.freeze([
  "structure",
  "schema",
  "lifecycle",
  "traceability",
  "full",
])

const systemClock: SpecClock = Object.freeze({ now: () => new Date() })
const systemOperationIds: SpecOperationIdGenerator = Object.freeze({
  operationId: () => globalThis.crypto.randomUUID(),
})

export class CardinalSpecManager implements SpecManager {
  private readonly store: SpecFileStore
  private readonly events: SpecEventPort
  private readonly git: GitIntegrationPort
  private readonly gitContext?: GitIntegrationContext
  private readonly clock: SpecClock
  private readonly operationIds: SpecOperationIdGenerator

  constructor(dependencies: SpecManagerDependencies) {
    this.store = dependencies.store
    this.events = dependencies.events
    this.git = dependencies.git
    this.gitContext = dependencies.gitContext
    this.clock = dependencies.clock ?? systemClock
    this.operationIds = dependencies.operationIds ?? systemOperationIds
  }

  async create(input: CreateSpecInput): Promise<SpecResult<SpecData>> {
    if (typeof input?.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(input.id)) {
      return specFailure("INVALID_SPEC_ID", "Spec IDs must be lowercase kebab-case and at most 64 characters.")
    }
    if (!nonEmpty(input.title) || !nonEmpty(input.description) || !nonEmpty(input.actor)) {
      return specFailure("VALIDATION_FAILED", "A title, description, and actor are required.")
    }

    const layout = await this.store.ensureLayout()
    if (!layout.success) return layout

    const listed = await this.store.list()
    if (!listed.success) return listed
    if (listed.data.some((location) => location.id === input.id)) {
      return specFailure("SPEC_ALREADY_EXISTS", `Spec '${input.id}' already exists.`)
    }

    const documents = createInitialDocuments(input, this.clock.now())
    const created = await this.store.create({ id: input.id, documents })
    if (!created.success) return created

    const operationId = this.operationIds.operationId()
    const started = await this.record("started", input.id, operationId, undefined, "new", { operation: "create", actor: input.actor })
    if (!started.success) return started
    const completed = await this.record("completed", input.id, operationId, undefined, "new", { operation: "create", actor: input.actor })
    if (!completed.success) return completed

    return this.get(input.id)
  }

  async get(specId: string): Promise<SpecResult<SpecData>> {
    const record = await this.store.read(specId)
    if (!record.success) return record
    return toSpecData(record.data)
  }

  async list(filter: SpecFilter = {}): Promise<SpecResult<readonly SpecSummary[]>> {
    if (filter.lifecycle !== undefined && !isSpecLifecycle(filter.lifecycle)) {
      return specFailure("VALIDATION_FAILED", `Unknown lifecycle filter '${String(filter.lifecycle)}'.`)
    }

    const listed = await this.store.list()
    if (!listed.success) return listed

    const summaries: SpecSummary[] = []
    for (const location of listed.data) {
      if (filter.lifecycle && location.lifecycle !== filter.lifecycle) continue
      const record = await this.store.read(location.id)
      if (!record.success) return record
      const title = parseSpecTitle(record.data.documents.spec?.content ?? "") ?? location.id
      if (filter.query && !`${location.id} ${title}`.toLowerCase().includes(filter.query.toLowerCase())) continue
      summaries.push(Object.freeze({ id: location.id, title, lifecycle: location.lifecycle }))
    }
    return specSuccess(Object.freeze(summaries))
  }

  async update(input: UpdateSpecInput): Promise<SpecResult<SpecData>> {
    if (!SPEC_DOCUMENT_KINDS.includes(input?.document)) {
      return specFailure("VALIDATION_FAILED", "The document must be 'spec' or 'phases'.")
    }
    if (typeof input.content !== "string" || !input.content.trim() || !nonEmpty(input.expectedHash)) {
      return specFailure("VALIDATION_FAILED", "Content and the expected hash are required.")
    }

    const updated = await this.store.withLock(input.specId, async () => {
      const existing = await this.store.read(input.specId)
      if (!existing.success) return existing

      const written = await this.store.writeDocument(input.specId, input.document, input.content, input.expectedHash)
      if (!written.success) return written

      const operationId = this.operationIds.operationId()
      const recorded = await this.record("completed", input.specId, operationId, existing.data.lifecycle, existing.data.lifecycle, {
        operation: "update",
        document: input.document,
        actor: input.actor,
      })
      if (!recorded.success) return recorded

      return this.get(input.specId)
    })

    if (!updated.success && updated.error.code === "LIFECYCLE_CONFLICT") {
      return specFailure("CONCURRENT_MODIFICATION", "The spec is locked by another operation.", updated.error)
    }
    return updated
  }

  async transition(input: TransitionSpecInput): Promise<SpecResult<TransitionResultData>> {
    if (!isSpecLifecycle(input?.target) || !isSpecLifecycle(input?.expectedCurrent)) {
      return specFailure("INVALID_TRANSITION", "The expected and target lifecycles must be valid.")
    }

    return this.store.withLock(input.specId, async () => {
      const record = await this.store.read(input.specId)
      if (!record.success) return record

      const transition = validateLifecycleTransition({
        from: record.data.lifecycle,
        to: input.target,
        expectedCurrent: input.expectedCurrent,
        reason: input.reason,
      })
      if (!transition.success) return transition

      const report = validateSpecRecord(record.data, "full")
      if (!report.valid) return specFailure("VALIDATION_FAILED", "The spec documents are not valid.", report)

      const operationId = this.operationIds.operationId()
      const started = await this.record(
        "started",
        input.specId,
        operationId,
        record.data.lifecycle,
        input.target,
        { operation: "transition", actor: input.actor, reason: input.reason },
      )
      if (!started.success) return started

      const validated = await this.record("validated", input.specId, operationId, record.data.lifecycle, input.target)
      if (!validated.success) return validated

      let gitEvidence: GitIntegrationEvidence | undefined
      if (input.target === "integrated") {
        if (!this.gitContext) {
          return specFailure("GIT_VERIFICATION_FAILED", "No target branch integration context is configured.")
        }
        const commitRefs = [...new Set((input.evidence ?? [])
          .filter((item) => item.kind.toLowerCase() === "commit" || /^[0-9a-f]{7,40}$/i.test(item.reference))
          .map((item) => item.reference))]
        if (commitRefs.length === 0) {
          return specFailure("GIT_VERIFICATION_FAILED", "A commit reference is required to verify integration.")
        }

        const verified = await this.git.verify({
          repositoryRoot: this.gitContext.repositoryRoot,
          specId: input.specId,
          targetBranch: this.gitContext.targetBranch,
          strategy: this.gitContext.strategy,
          commitRefs,
        })
        if (!verified.success) {
          return specFailure("GIT_VERIFICATION_FAILED", verified.error.message, verified.error.details)
        }
        gitEvidence = verified.data
      }

      const moved = await this.store.move(input.specId, record.data.lifecycle, input.target)
      if (!moved.success) return moved

      const current = await this.store.read(input.specId)
      if (!current.success || current.data.lifecycle !== input.target) {
        return specFailure("RECOVERY_REQUIRED", `Spec '${input.specId}' moved but its target state could not be verified.`)
      }

      const confirmed = await this.record("move_confirmed", input.specId, operationId, record.data.lifecycle, input.target)
      if (!confirmed.success) return confirmed
      const completed = await this.record("completed", input.specId, operationId, record.data.lifecycle, input.target, {
        ...(gitEvidence ? { targetHead: gitEvidence.targetHead } : {}),
      })
      if (!completed.success) return completed

      const data = await toSpecData(current.data)
      if (!data.success) return data
      return specSuccess(
        Object.freeze({
          spec: data.data,
          from: record.data.lifecycle,
          to: input.target,
          operationId,
          ...(gitEvidence ? { gitEvidence } : {}),
        }),
      )
    })
  }

  async validate(specId: string, level: ValidationLevel = "full"): Promise<SpecResult<ValidationReport>> {
    if (!VALIDATION_LEVELS.includes(level)) {
      return specFailure("VALIDATION_FAILED", `Unknown validation level '${String(level)}'.`)
    }
    const record = await this.store.read(specId)
    if (!record.success) return record
    return specSuccess(validateSpecRecord(record.data, level))
  }

  async reconcile(): Promise<SpecResult<ReconciliationResult>> {
    const layout = await this.store.ensureLayout()
    if (!layout.success) return layout

    const listed = await this.store.list()
    if (!listed.success) return listed

    const pending: ReconciliationIssue[] = []
    const counts = new Map<string, number>()
    for (const location of listed.data) counts.set(location.id, (counts.get(location.id) ?? 0) + 1)
    for (const [specId, count] of counts) {
      if (count > 1) {
        pending.push({ specId, code: "LIFECYCLE_CONFLICT", message: `Spec '${specId}' exists in ${count} lifecycle directories.` })
      }
    }

    for (const specId of counts.keys()) {
      const read = await this.store.read(specId)
      if (!read.success) {
        if (!pending.some((item) => item.specId === specId && item.code === read.error.code)) {
          pending.push({ specId, code: read.error.code, message: read.error.message })
        }
        continue
      }
      for (const entry of read.data.extraEntries ?? []) {
        pending.push({ specId, code: "EXTRA_ENTRY", message: `Unexpected entry '${entry}'.` })
      }
      for (const document of SPEC_DOCUMENT_KINDS) {
        if (!read.data.documents[document]) {
          pending.push({ specId, code: "MISSING_DOCUMENT", message: `Missing ${document} document.` })
        }
      }
    }

    return specSuccess(
      Object.freeze({
        repaired: Object.freeze(["lifecycle-layout"]),
        pending: Object.freeze(pending),
      }),
    )
  }

  private async record(
    type: SpecOperationEventType,
    specId: string,
    operationId: string,
    from?: SpecLifecycle,
    to?: SpecLifecycle,
    details?: Readonly<Record<string, unknown>>,
  ): Promise<SpecResult<void>> {
    return this.events.append({
      operationId,
      specId,
      type,
      at: this.clock.now().toISOString(),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(details ? { details } : {}),
    })
  }
}

async function toSpecData(record: {
  readonly id: string
  readonly lifecycle: SpecLifecycle
  readonly directory: string
  readonly documents: Partial<Record<"spec" | "phases", { readonly content: string; readonly hash: string }>>
}): Promise<SpecResult<SpecData>> {
  const spec = record.documents.spec
  const phases = record.documents.phases
  if (!spec || !phases) return specFailure("VALIDATION_FAILED", "Both spec.md and phases.md are required.")

  return specSuccess(
    Object.freeze({
      id: record.id,
      title: parseSpecTitle(spec.content) ?? record.id,
      lifecycle: record.lifecycle,
      directory: record.directory,
      documents: Object.freeze({ spec: spec.content, phases: phases.content }),
      hashes: Object.freeze({ spec: spec.hash, phases: phases.hash }),
    }),
  )
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}
