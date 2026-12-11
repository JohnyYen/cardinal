export const SPEC_LIFECYCLES = ["new", "specifying", "in_progress", "integrated"] as const
export type SpecLifecycle = (typeof SPEC_LIFECYCLES)[number]

export const SPEC_DIRECTORIES: Readonly<Record<SpecLifecycle, string>> = Object.freeze({
  new: "01-new",
  specifying: "02-specifying",
  in_progress: "03-in-progress",
  integrated: "04-integrated",
})

export const SPEC_DOCUMENT_KINDS = ["spec", "phases"] as const
export type SpecDocumentKind = (typeof SPEC_DOCUMENT_KINDS)[number]

export const SPEC_DOCUMENT_FILES: Readonly<Record<SpecDocumentKind, string>> = Object.freeze({
  spec: "spec.md",
  phases: "phases.md",
})

export type SpecErrorCode =
  | "SPEC_NOT_FOUND"
  | "SPEC_ALREADY_EXISTS"
  | "INVALID_SPEC_ID"
  | "INVALID_TRANSITION"
  | "VALIDATION_FAILED"
  | "CONCURRENT_MODIFICATION"
  | "LIFECYCLE_CONFLICT"
  | "GIT_VERIFICATION_FAILED"
  | "STORAGE_ERROR"
  | "RECOVERY_REQUIRED"

export interface SpecError {
  readonly code: SpecErrorCode
  readonly message: string
  readonly details?: unknown
}

export type SpecResult<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly error: SpecError }

export function specSuccess<T>(data: T): SpecResult<T> {
  return { success: true, data }
}

export function specFailure<T = never>(code: SpecErrorCode, message: string, details?: unknown): SpecResult<T> {
  return { success: false, error: { code, message, ...(details === undefined ? {} : { details }) } }
}

export interface SpecDocumentRecord {
  readonly content: string
  readonly hash: string
}

export interface SpecRecord {
  readonly id: string
  readonly lifecycle: SpecLifecycle
  readonly directory: string
  readonly documents: Partial<Record<SpecDocumentKind, SpecDocumentRecord>>
  readonly extraEntries?: readonly string[]
}

export interface SpecLocation {
  readonly id: string
  readonly lifecycle: SpecLifecycle
  readonly directory: string
}

export interface SpecSummary {
  readonly id: string
  readonly title: string
  readonly lifecycle: SpecLifecycle
}

export interface SpecData extends SpecSummary {
  readonly directory: string
  readonly documents: Readonly<Record<SpecDocumentKind, string>>
  readonly hashes: Readonly<Record<SpecDocumentKind, string>>
}

export interface SpecFilter {
  readonly lifecycle?: SpecLifecycle
  readonly query?: string
}

export interface Evidence {
  readonly id: string
  readonly kind: string
  readonly reference: string
  readonly description?: string
}

export interface CreateSpecInput {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly actor: string
}

export interface UpdateSpecInput {
  readonly specId: string
  readonly document: SpecDocumentKind
  readonly content: string
  readonly expectedHash: string
  readonly actor: string
}

export interface TransitionSpecInput {
  readonly specId: string
  readonly expectedCurrent: SpecLifecycle
  readonly target: SpecLifecycle
  readonly reason: string
  readonly actor: string
  readonly evidence?: readonly Evidence[]
}

export type ValidationLevel = "structure" | "schema" | "lifecycle" | "traceability" | "full"

export interface ValidationIssue {
  readonly level: ValidationLevel
  readonly code: string
  readonly message: string
  readonly document?: SpecDocumentKind
}

export interface ValidationReport {
  readonly specId: string
  readonly level: ValidationLevel
  readonly valid: boolean
  readonly issues: readonly ValidationIssue[]
}

export interface TransitionResultData {
  readonly spec: SpecData
  readonly from: SpecLifecycle
  readonly to: SpecLifecycle
  readonly operationId: string
  readonly gitEvidence?: GitIntegrationEvidence
}

export interface ReconciliationIssue {
  readonly specId?: string
  readonly code: string
  readonly message: string
}

export interface ReconciliationResult {
  readonly repaired: readonly string[]
  readonly pending: readonly ReconciliationIssue[]
}

export interface SpecFileStore {
  ensureLayout(): Promise<SpecResult<void>>
  list(): Promise<SpecResult<readonly SpecLocation[]>>
  read(specId: string): Promise<SpecResult<SpecRecord>>
  create(input: {
    readonly id: string
    readonly documents: Readonly<Record<SpecDocumentKind, string>>
  }): Promise<SpecResult<SpecLocation>>
  writeDocument(
    specId: string,
    document: SpecDocumentKind,
    content: string,
    expectedHash: string,
  ): Promise<SpecResult<SpecDocumentRecord>>
  move(specId: string, from: SpecLifecycle, to: SpecLifecycle): Promise<SpecResult<SpecLocation>>
  withLock<T>(specId: string, action: () => Promise<SpecResult<T>>): Promise<SpecResult<T>>
}

export type SpecOperationEventType = "started" | "validated" | "move_confirmed" | "completed"

export interface SpecOperationEvent {
  readonly operationId: string
  readonly specId: string
  readonly type: SpecOperationEventType
  readonly at: string
  readonly from?: SpecLifecycle
  readonly to?: SpecLifecycle
  readonly details?: Readonly<Record<string, unknown>>
}

export interface SpecEventPort {
  append(event: SpecOperationEvent): Promise<SpecResult<void>>
  list(specId?: string): Promise<SpecResult<readonly SpecOperationEvent[]>>
}

export interface GitIntegrationRequest {
  readonly repositoryRoot: string
  readonly specId: string
  readonly targetBranch: string
  readonly strategy: "merge" | "squash"
  readonly commitRefs: readonly string[]
}

export interface GitIntegrationEvidence {
  readonly specId: string
  readonly targetBranch: string
  readonly targetHead: string
  readonly integratedCommits: readonly string[]
  readonly strategy: "merge" | "squash"
  readonly verifiedAt: string
}

export interface GitIntegrationPort {
  verify(request: GitIntegrationRequest): Promise<SpecResult<GitIntegrationEvidence>>
}

export interface SpecClock {
  now(): Date
}

export interface SpecOperationIdGenerator {
  operationId(): string
}

export interface SpecMemoryScope {
  readonly projectId: string
  readonly specId: string
}

export interface SpecMemoryPort {
  recall(scope: SpecMemoryScope, query: string): Promise<SpecResult<readonly string[]>>
  propose(scope: SpecMemoryScope, content: string): Promise<SpecResult<void>>
}
