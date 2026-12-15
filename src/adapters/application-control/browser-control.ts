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
  type BrowserDriverPort,
} from "../../core/application-control/contracts.ts"

const CAPABILITIES: readonly ApplicationCapability[] = Object.freeze([
  "discover",
  "launch",
  "connect",
  "observe",
  "navigate",
  "interact",
  "verify",
  "capture-evidence",
  "cleanup",
])

interface BrowserSession {
  readonly session: ApplicationSession
  readonly driverSessionId: string
}

export class BrowserApplicationControl implements ApplicationControlAdapter {
  readonly kind = "browser" as const
  readonly capabilities = CAPABILITIES
  private readonly driver?: BrowserDriverPort
  private readonly sessions = new Map<string, BrowserSession>()

  constructor(driver?: BrowserDriverPort) {
    this.driver = driver
  }

  async discover(): Promise<ApplicationControlResult<readonly ApplicationTarget[]>> {
    if (!this.driver) return this.unavailable("discover")
    return this.driver.discover()
  }

  async launch(request: ApplicationLaunchRequest): Promise<ApplicationControlResult<ApplicationSession>> {
    if (!request?.target || request.target.kind !== "browser") {
      return applicationFailure("INVALID_ARGUMENT", "A browser launch request with a target is required.")
    }
    if (!this.driver) return this.unavailable("launch")

    const launched = await this.driver.launch(request)
    if (!launched.ok) return launched
    const session: ApplicationSession = Object.freeze({
      id: `browser-${randomUUID()}`,
      target: request.target,
      capabilities: this.capabilities,
      startedAt: new Date().toISOString(),
      status: "connected",
    })
    this.sessions.set(session.id, { session, driverSessionId: launched.value.sessionId })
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
    if (!this.driver) return this.unavailable("observe")

    const observed = await this.driver.observe(state.driverSessionId)
    if (!observed.ok) return observed
    return applicationSuccess(observation(state, observed.value))
  }

  async navigate(sessionId: string, location: string): Promise<ApplicationControlResult<ApplicationObservation>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    if (!this.driver) return this.unavailable("navigate")

    const navigated = await this.driver.navigate(state.driverSessionId, location)
    if (!navigated.ok) return navigated
    return applicationSuccess(observation(state, navigated.value))
  }

  async interact(sessionId: string, input: string): Promise<ApplicationControlResult<ApplicationObservation>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    if (!this.driver) return this.unavailable("interact")

    const interacted = await this.driver.interact(state.driverSessionId, input)
    if (!interacted.ok) return interacted
    return applicationSuccess(observation(state, interacted.value))
  }

  async verify(sessionId: string, expected: string): Promise<ApplicationControlResult<ApplicationVerification>> {
    if (typeof expected !== "string" || !expected.trim()) {
      return applicationFailure("INVALID_ARGUMENT", "An expected observation is required.")
    }
    const observed = await this.observe(sessionId)
    if (!observed.ok) return observed
    return applicationSuccess(
      Object.freeze({
        expected,
        matched: observed.value.output.includes(expected),
        observation: observed.value,
      }),
    )
  }

  async captureEvidence(sessionId: string): Promise<ApplicationControlResult<ApplicationEvidence>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    if (!this.driver) return this.unavailable("capture-evidence")

    const screenshot = await this.driver.screenshot(state.driverSessionId)
    if (screenshot.ok) {
      return applicationSuccess(
        Object.freeze({
          id: `evidence-${randomUUID()}`,
          sessionId,
          targetId: state.session.target.id,
          kind: "screenshot" as const,
          content: screenshot.value.data,
          mimeType: screenshot.value.mimeType,
          capturedAt: new Date().toISOString(),
        }),
      )
    }

    const observed = await this.observe(sessionId)
    if (!observed.ok) return observed
    return applicationSuccess(
      Object.freeze({
        id: `evidence-${randomUUID()}`,
        sessionId,
        targetId: state.session.target.id,
        kind: "observation" as const,
        content: observed.value.output,
        capturedAt: observed.value.at,
      }),
    )
  }

  async cleanup(sessionId: string): Promise<ApplicationControlResult<void>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    if (!this.driver) return this.unavailable("cleanup")

    const closed = await this.driver.close(state.driverSessionId)
    if (closed.ok) this.sessions.delete(sessionId)
    return closed
  }

  private unavailable<T>(operation: string): ApplicationControlResult<T> {
    return applicationFailure("DRIVER_UNAVAILABLE", `No browser driver is configured for '${operation}'.`)
  }
}

function observation(
  state: BrowserSession,
  observed: { readonly text: string; readonly url?: string; readonly title?: string },
): ApplicationObservation {
  const location = [observed.title, observed.url].filter((part): part is string => Boolean(part)).join(" | ")
  return Object.freeze({
    sessionId: state.session.id,
    output: location ? `${location}\n\n${observed.text}` : observed.text,
    running: true,
    at: new Date().toISOString(),
  })
}

function sessionNotFound(sessionId: string): ApplicationControlResult<never> {
  return applicationFailure("SESSION_NOT_FOUND", `Session '${sessionId}' is not active.`)
}
