import type { Result } from "../result.ts"
import type { ExecutionEvent, ExecutionSnapshot } from "./snapshot.ts"

export type ExecutionStateErrorCode =
  | "INVALID_ARGUMENT"
  | "NOT_FOUND"
  | "CONFLICT"
  | "STORAGE_ERROR"
  | "CORRUPT_SNAPSHOT"
  | "CORRUPT_JOURNAL"
  | "RECOVERY_REQUIRED"

export interface ExecutionStateError {
  readonly code: ExecutionStateErrorCode
  readonly message: string
  readonly details?: unknown
}

export type ExecutionStateResult<T> = Result<T, ExecutionStateError>

export function executionStateSuccess<T>(value: T): ExecutionStateResult<T> {
  return { ok: true, value }
}

export function executionStateFailure<T = never>(
  code: ExecutionStateErrorCode,
  message: string,
  details?: unknown,
): ExecutionStateResult<T> {
  return { ok: false, error: { code, message, ...(details === undefined ? {} : { details }) } }
}

export interface ExecutionSnapshotStore {
  read(executionId: string): Promise<ExecutionStateResult<ExecutionSnapshot | undefined>>
  write(snapshot: ExecutionSnapshot): Promise<ExecutionStateResult<void>>
}

export interface ExecutionEventJournal {
  append(event: ExecutionEvent): Promise<ExecutionStateResult<void>>
  list(executionId: string): Promise<ExecutionStateResult<readonly ExecutionEvent[]>>
}

export interface ExecutionStatePort extends ExecutionSnapshotStore, ExecutionEventJournal {
  listExecutions(): Promise<ExecutionStateResult<readonly string[]>>
}
