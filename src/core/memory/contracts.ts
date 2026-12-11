import type { Result } from "../result.ts"

export const MEMORY_SCOPES = ["global", "project", "spec"] as const
export type MemoryScope = (typeof MEMORY_SCOPES)[number]

export interface MemoryIdentity {
  readonly projectId?: string
  readonly specId?: string
}

export interface MemoryQuery extends MemoryIdentity {
  readonly scope: MemoryScope
  readonly text: string
  readonly limit?: number
}

export interface MemoryRecord extends MemoryIdentity {
  readonly id: string
  readonly scope: MemoryScope
  readonly content: string
  readonly title?: string
  readonly tags?: readonly string[]
  readonly metadata?: Readonly<Record<string, unknown>>
}

export interface MemoryRecordInput extends MemoryIdentity {
  readonly scope: MemoryScope
  readonly title: string
  readonly content: string
  readonly type?: string
  readonly tags?: readonly string[]
}

export type MemoryErrorCode =
  | "INVALID_SCOPE"
  | "INVALID_ARGUMENT"
  | "PROVIDER_UNAVAILABLE"
  | "APPROVAL_REQUIRED"
  | "PROMOTION_NOT_ALLOWED"
  | "PROVIDER_ERROR"

export interface MemoryError {
  readonly code: MemoryErrorCode
  readonly message: string
  readonly details?: unknown
}

export type MemoryResult<T> = Result<T, MemoryError>

export function memorySuccess<T>(value: T): MemoryResult<T> {
  return { ok: true, value }
}

export function memoryFailure<T = never>(code: MemoryErrorCode, message: string, details?: unknown): MemoryResult<T> {
  return { ok: false, error: { code, message, ...(details === undefined ? {} : { details }) } }
}

export interface MemoryProviderPort {
  recall(query: MemoryQuery): Promise<MemoryResult<readonly MemoryRecord[]>>
  store(record: MemoryRecordInput): Promise<MemoryResult<MemoryRecord>>
}

export interface MemoryPromotionProposal {
  readonly record: MemoryRecord
  readonly targetScope: MemoryScope
  readonly reason: string
  readonly requiresApproval: boolean
}
