import type { Result } from "../result.ts"

export const APPLICATION_KINDS = ["cli", "tui", "browser", "desktop", "mobile"] as const
export type ApplicationKind = (typeof APPLICATION_KINDS)[number]

export const APPLICATION_CAPABILITIES = [
  "discover",
  "launch",
  "connect",
  "observe",
  "navigate",
  "interact",
  "verify",
  "capture-evidence",
  "cleanup",
] as const
export type ApplicationCapability = (typeof APPLICATION_CAPABILITIES)[number]

export interface ApplicationTarget {
  readonly id: string
  readonly kind: ApplicationKind
  readonly label: string
  readonly description?: string
}

export interface ApplicationLaunchRequest {
  readonly target: ApplicationTarget
  readonly command?: string
  readonly args?: readonly string[]
  readonly cwd?: string
  readonly env?: Readonly<Record<string, string>>
  readonly timeoutMs?: number
}

export interface ApplicationSession {
  readonly id: string
  readonly target: ApplicationTarget
  readonly capabilities: readonly ApplicationCapability[]
  readonly startedAt: string
  readonly status: "connected" | "running" | "closed"
}

export interface ApplicationObservation {
  readonly sessionId: string
  readonly output: string
  readonly running: boolean
  readonly exitCode?: number
  readonly at: string
}

export interface ApplicationVerification {
  readonly expected: string
  readonly matched: boolean
  readonly observation: ApplicationObservation
}

export interface ApplicationEvidence {
  readonly id: string
  readonly sessionId: string
  readonly targetId: string
  readonly kind: "observation" | "screenshot" | "transcript"
  readonly content: string
  readonly mimeType?: string
  readonly capturedAt: string
}

export type ApplicationControlErrorCode =
  | "INVALID_ARGUMENT"
  | "UNSUPPORTED"
  | "TARGET_NOT_FOUND"
  | "SESSION_NOT_FOUND"
  | "DUPLICATE_ADAPTER"
  | "TIMEOUT"
  | "COMMAND_FAILED"
  | "DRIVER_UNAVAILABLE"

export interface ApplicationControlError {
  readonly code: ApplicationControlErrorCode
  readonly message: string
  readonly details?: unknown
}

export type ApplicationControlResult<T> = Result<T, ApplicationControlError>

export function applicationSuccess<T>(value: T): ApplicationControlResult<T> {
  return { ok: true, value }
}

export function applicationFailure<T = never>(
  code: ApplicationControlErrorCode,
  message: string,
  details?: unknown,
): ApplicationControlResult<T> {
  return { ok: false, error: { code, message, ...(details === undefined ? {} : { details }) } }
}

export interface ApplicationControlAdapter {
  readonly kind: ApplicationKind
  readonly capabilities: readonly ApplicationCapability[]
  discover(): Promise<ApplicationControlResult<readonly ApplicationTarget[]>>
  launch(request: ApplicationLaunchRequest): Promise<ApplicationControlResult<ApplicationSession>>
  connect(sessionId: string): Promise<ApplicationControlResult<ApplicationSession>>
  observe(sessionId: string): Promise<ApplicationControlResult<ApplicationObservation>>
  interact(sessionId: string, input: string): Promise<ApplicationControlResult<ApplicationObservation>>
  verify(sessionId: string, expected: string): Promise<ApplicationControlResult<ApplicationVerification>>
  captureEvidence(sessionId: string): Promise<ApplicationControlResult<ApplicationEvidence>>
  cleanup(sessionId: string): Promise<ApplicationControlResult<void>>
  navigate?(sessionId: string, location: string): Promise<ApplicationControlResult<ApplicationObservation>>
}

export interface BrowserDriverPort {
  discover(): Promise<ApplicationControlResult<readonly ApplicationTarget[]>>
  launch(request: ApplicationLaunchRequest): Promise<ApplicationControlResult<{ sessionId: string; info?: string }>>
  observe(sessionId: string): Promise<ApplicationControlResult<{ text: string; url?: string; title?: string }>>
  navigate(sessionId: string, location: string): Promise<ApplicationControlResult<{ url: string; text: string }>>
  interact(sessionId: string, input: string): Promise<ApplicationControlResult<{ text: string }>>
  screenshot(sessionId: string): Promise<ApplicationControlResult<{ mimeType: string; data: string }>>
  close(sessionId: string): Promise<ApplicationControlResult<void>>
}
