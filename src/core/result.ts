export type CoreErrorCode =
  | "INVALID_ARGUMENT"
  | "DUPLICATE_ID"
  | "NOT_FOUND"
  | "AMBIGUOUS_MATCH"
  | "MODEL_NOT_FOUND"
  | "INVALID_DEPENDENCY"
  | "DEPENDENCY_NOT_FOUND"
  | "DEPENDENCY_CYCLE"

export interface CoreError {
  readonly code: CoreErrorCode
  readonly message: string
}

export type Result<T, E = CoreError> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E }

export function success<T>(value: T): Result<T> {
  return { ok: true, value }
}

export function failure<T = never>(code: CoreErrorCode, message: string): Result<T> {
  return { ok: false, error: { code, message } }
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

export function isStringList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every(isNonEmptyString)
}
