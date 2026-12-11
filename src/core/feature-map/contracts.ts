import type { Result } from "../result.ts"

export const FEATURE_CERTAINTIES = ["confirmed", "inferred", "pending"] as const
export type FeatureCertainty = (typeof FEATURE_CERTAINTIES)[number]

export const FEATURE_LIST_FIELDS = ["entrypoints", "components", "rules", "flows", "verifications"] as const
export type FeatureListField = (typeof FEATURE_LIST_FIELDS)[number]

export interface FeatureEntry {
  readonly id: string
  readonly name: string
  readonly summary: string
  readonly certainty: FeatureCertainty
  readonly entrypoints: readonly string[]
  readonly components: readonly string[]
  readonly rules: readonly string[]
  readonly flows: readonly string[]
  readonly verifications: readonly string[]
}

export interface FeatureMap {
  readonly version: 1
  readonly project: string
  readonly features: readonly FeatureEntry[]
}

export type FeatureMapErrorCode =
  | "FEATURE_MAP_NOT_FOUND"
  | "FEATURE_MAP_ALREADY_EXISTS"
  | "INVALID_FEATURE_MAP"
  | "FEATURE_NOT_FOUND"
  | "DUPLICATE_FEATURE"
  | "STORAGE_ERROR"

export interface FeatureMapError {
  readonly code: FeatureMapErrorCode
  readonly message: string
  readonly details?: unknown
}

export type FeatureMapResult<T> = Result<T, FeatureMapError>

export function featureMapSuccess<T>(value: T): FeatureMapResult<T> {
  return { ok: true, value }
}

export function featureMapFailure<T = never>(code: FeatureMapErrorCode, message: string, details?: unknown): FeatureMapResult<T> {
  return { ok: false, error: { code, message, ...(details === undefined ? {} : { details }) } }
}

export interface FeatureMapStore {
  read(): Promise<FeatureMapResult<string | undefined>>
  write(content: string): Promise<FeatureMapResult<void>>
}

export interface FeatureMapFilter {
  readonly certainty?: FeatureCertainty
  readonly text?: string
}

export interface FeatureMapIssue {
  readonly code: string
  readonly message: string
  readonly featureId?: string
  readonly field?: string
}

export interface FeatureMapValidationReport {
  readonly valid: boolean
  readonly issues: readonly FeatureMapIssue[]
}

export interface CreateFeatureMapInput {
  readonly project: string
  readonly features?: readonly FeatureEntry[]
}

export interface UpdateFeatureMapInput {
  readonly feature: FeatureEntry
  readonly replace?: boolean
}
