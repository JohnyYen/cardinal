import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process"
import { randomUUID } from "node:crypto"
import {
  applicationFailure,
  applicationSuccess,
  type ApplicationCapability,
  type ApplicationControlAdapter,
  type ApplicationControlResult,
  type ApplicationEvidence,
  type ApplicationLaunchRequest,
  type ApplicationObservation,
  type ApplicationSession,
  type ApplicationTarget,
  type ApplicationVerification,
} from "../../core/application-control/contracts.ts"

const CAPABILITIES: readonly ApplicationCapability[] = Object.freeze([
  "discover",
  "launch",
  "connect",
  "observe",
  "interact",
  "verify",
  "capture-evidence",
  "cleanup",
])

interface CliSession {
  session: ApplicationSession
  readonly child: ChildProcessWithoutNullStreams
  output: string
  running: boolean
  exitCode?: number
  timeout?: ReturnType<typeof setTimeout>
}

export class CliApplicationControl implements ApplicationControlAdapter {
  readonly kind = "cli" as const
  readonly capabilities = CAPABILITIES
  private readonly sessions = new Map<string, CliSession>()

  async discover(): Promise<ApplicationControlResult<readonly ApplicationTarget[]>> {
    return applicationSuccess(
      Object.freeze([
        Object.freeze({
          id: "local-process",
          kind: "cli" as const,
          label: "Local CLI process",
          description: "A bounded local process session.",
        }),
      ]),
    )
  }

  async launch(request: ApplicationLaunchRequest): Promise<ApplicationControlResult<ApplicationSession>> {
    if (!request?.target || request.target.kind !== "cli") {
      return applicationFailure("INVALID_ARGUMENT", "A CLI launch request with a target is required.")
    }
    if (typeof request.command !== "string" || !request.command.trim()) {
      return applicationFailure("INVALID_ARGUMENT", "A command is required for a CLI session.")
    }
    if (request.args !== undefined && (!Array.isArray(request.args) || request.args.some((arg) => typeof arg !== "string"))) {
      return applicationFailure("INVALID_ARGUMENT", "Command arguments must be a list of strings.")
    }
    if (
      request.timeoutMs !== undefined &&
      (!Number.isSafeInteger(request.timeoutMs) || request.timeoutMs < 1)
    ) {
      return applicationFailure("INVALID_ARGUMENT", "The timeout must be a positive integer.")
    }

    let child: ChildProcessWithoutNullStreams
    try {
      child = spawn(request.command, [...(request.args ?? [])], {
        cwd: request.cwd,
        env: { ...process.env, ...(request.env ?? {}) },
        stdio: ["pipe", "pipe", "pipe"],
        shell: false,
      })
    } catch (error) {
      return applicationFailure("COMMAND_FAILED", error instanceof Error ? error.message : String(error))
    }

    const session: ApplicationSession = Object.freeze({
      id: `cli-${randomUUID()}`,
      target: request.target,
      capabilities: this.capabilities,
      startedAt: new Date().toISOString(),
      status: "running",
    })
    const state: CliSession = { session, child, output: "", running: true }
    this.sessions.set(session.id, state)

    child.stdout.on("data", (chunk) => append(state, String(chunk)))
    child.stderr.on("data", (chunk) => append(state, String(chunk)))
    child.stdin.on("error", (error) => append(state, `[stdin error] ${error.message}\n`))
    child.on("error", (error) => {
      append(state, `[process error] ${error.message}\n`)
      state.running = false
    })
    child.on("close", (code) => {
      state.running = false
      state.exitCode = code ?? undefined
      if (state.timeout) {
        clearTimeout(state.timeout)
        state.timeout = undefined
      }
      state.session = Object.freeze({ ...state.session, status: "closed" })
    })

    if (request.timeoutMs !== undefined) {
      state.timeout = setTimeout(() => {
        append(state, `[timeout after ${request.timeoutMs}ms]\n`)
        child.kill("SIGTERM")
      }, request.timeoutMs)
    }

    return applicationSuccess(session)
  }

  async connect(sessionId: string): Promise<ApplicationControlResult<ApplicationSession>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    return applicationSuccess(state.session)
  }

  async observe(sessionId: string): Promise<ApplicationControlResult<ApplicationObservation>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    return applicationSuccess(observation(state))
  }

  async interact(sessionId: string, input: string): Promise<ApplicationControlResult<ApplicationObservation>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    if (typeof input !== "string") return applicationFailure("INVALID_ARGUMENT", "Interaction input must be a string.")
    if (!state.running) return applicationFailure("COMMAND_FAILED", "The process is no longer running.")

    try {
      state.child.stdin.write(input.endsWith("\n") ? input : `${input}\n`)
    } catch (error) {
      return applicationFailure("COMMAND_FAILED", error instanceof Error ? error.message : String(error))
    }
    return applicationSuccess(observation(state))
  }

  async verify(sessionId: string, expected: string): Promise<ApplicationControlResult<ApplicationVerification>> {
    if (typeof expected !== "string" || !expected.trim()) {
      return applicationFailure("INVALID_ARGUMENT", "An expected observation is required.")
    }
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    const current = observation(state)
    return applicationSuccess(
      Object.freeze({ expected, matched: current.output.includes(expected), observation: current }),
    )
  }

  async captureEvidence(sessionId: string): Promise<ApplicationControlResult<ApplicationEvidence>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    const current = observation(state)
    return applicationSuccess(
      Object.freeze({
        id: `evidence-${randomUUID()}`,
        sessionId,
        targetId: state.session.target.id,
        kind: "observation" as const,
        content: current.output,
        capturedAt: current.at,
      }),
    )
  }

  async cleanup(sessionId: string): Promise<ApplicationControlResult<void>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    if (state.timeout) {
      clearTimeout(state.timeout)
      state.timeout = undefined
    }
    if (state.running) {
      state.running = false
      state.child.kill("SIGTERM")
    }
    this.sessions.delete(sessionId)
    return applicationSuccess(undefined)
  }
}

function append(state: CliSession, text: string): void {
  state.output = `${state.output}${text}`.slice(-100_000)
}

function observation(state: CliSession): ApplicationObservation {
  return Object.freeze({
    sessionId: state.session.id,
    output: state.output,
    running: state.running,
    ...(state.exitCode === undefined ? {} : { exitCode: state.exitCode }),
    at: new Date().toISOString(),
  })
}

function sessionNotFound(sessionId: string): ApplicationControlResult<never> {
  return applicationFailure("SESSION_NOT_FOUND", `Session '${sessionId}' is not active.`)
}
