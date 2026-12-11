import type { Result } from "../result.ts"

export type CodeIntelligenceSource = "codegraph" | "native"

export interface CodeExplorationRequest {
  readonly projectRoot: string
  readonly query: string
  readonly maxFiles?: number
  readonly limit?: number
}

export interface CodeExplorationEntry {
  readonly path: string
  readonly line?: number
  readonly symbol?: string
  readonly excerpt: string
}

export interface CodeExplorationResult {
  readonly source: CodeIntelligenceSource
  readonly request: CodeExplorationRequest
  readonly entries: readonly CodeExplorationEntry[]
  readonly notice?: string
}

export interface CodeGraphDetection {
  readonly available: boolean
  readonly version?: string
  readonly reason?: string
}

export interface CodeGraphProjectStatus {
  readonly initialized: boolean
  readonly summary?: string
  readonly files?: number
  readonly symbols?: number
}

export interface CodeIntelligenceStatus {
  readonly available: boolean
  readonly initialized: boolean
  readonly root: string
  readonly version?: string
  readonly reason?: string
}

export type CodeIntelligenceErrorCode =
  | "INVALID_ARGUMENT"
  | "CODEGRAPH_UNAVAILABLE"
  | "CODEGRAPH_NOT_INITIALIZED"
  | "COMMAND_FAILED"

export interface CodeIntelligenceError {
  readonly code: CodeIntelligenceErrorCode
  readonly message: string
  readonly details?: unknown
}

export type CodeIntelligenceResult<T> = Result<T, CodeIntelligenceError>

export function codeIntelligenceSuccess<T>(value: T): CodeIntelligenceResult<T> {
  return { ok: true, value }
}

export function codeIntelligenceFailure<T = never>(
  code: CodeIntelligenceErrorCode,
  message: string,
  details?: unknown,
): CodeIntelligenceResult<T> {
  return { ok: false, error: { code, message, ...(details === undefined ? {} : { details }) } }
}

export interface CodeGraphPort {
  detect(): Promise<CodeIntelligenceResult<CodeGraphDetection>>
  status(projectRoot: string): Promise<CodeIntelligenceResult<CodeGraphProjectStatus>>
  initialize(projectRoot: string): Promise<CodeIntelligenceResult<{ initialized: boolean; output: string }>>
  explore(request: CodeExplorationRequest): Promise<CodeIntelligenceResult<readonly CodeExplorationEntry[]>>
}

export interface NativeCodeReaderPort {
  listFiles(projectRoot: string): Promise<readonly string[]>
  readFile(filePath: string): Promise<string>
}

export interface CodeGraphCommandResult {
  readonly stdout: string
  readonly stderr: string
  readonly exitCode: number
}

export interface CodeGraphCommandRunnerPort {
  run(args: readonly string[], options: { readonly cwd: string }): Promise<CodeIntelligenceResult<CodeGraphCommandResult>>
}
