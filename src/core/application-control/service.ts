import {
  applicationFailure,
  applicationSuccess,
  type ApplicationCapability,
  type ApplicationControlAdapter,
  type ApplicationControlError,
  type ApplicationControlResult,
  type ApplicationEvidence,
  type ApplicationKind,
  type ApplicationLaunchRequest,
  type ApplicationObservation,
  type ApplicationSession,
  type ApplicationTarget,
  type ApplicationVerification,
} from "./contracts.ts"

export class ApplicationControlService {
  private readonly adapters = new Map<ApplicationKind, ApplicationControlAdapter>()
  private readonly sessions = new Map<string, ApplicationControlAdapter>()

  register(adapter: ApplicationControlAdapter): ApplicationControlResult<ApplicationControlAdapter> {
    if (!adapter || typeof adapter.kind !== "string" || !Array.isArray(adapter.capabilities)) {
      return applicationFailure("INVALID_ARGUMENT", "An adapter with a kind and capabilities is required.")
    }
    if (this.adapters.has(adapter.kind)) {
      return applicationFailure("DUPLICATE_ADAPTER", `An adapter for '${adapter.kind}' is already registered.`)
    }
    this.adapters.set(adapter.kind, adapter)
    return applicationSuccess(adapter)
  }

  async discover(kind?: ApplicationKind): Promise<ApplicationControlResult<readonly ApplicationTarget[]>> {
    const adapters = kind
      ? this.adapters.has(kind)
        ? [this.adapters.get(kind) as ApplicationControlAdapter]
        : []
      : [...this.adapters.values()]
    if (kind && adapters.length === 0) {
      return applicationFailure("UNSUPPORTED", `No adapter is registered for '${kind}'.`)
    }

    const targets: ApplicationTarget[] = []
    const failures: ApplicationControlError[] = []
    for (const adapter of adapters) {
      const supported = requireCapability(adapter, "discover")
      if (!supported.ok) {
        if (kind) return supported
        continue
      }
      const discovered = await adapter.discover()
      if (!discovered.ok) {
        if (kind) return discovered
        failures.push(discovered.error)
        continue
      }
      targets.push(...discovered.value)
    }
    if (targets.length === 0 && failures.length > 0) {
      const first = failures[0]
      return applicationFailure(first.code, first.message, first.details)
    }
    return applicationSuccess(Object.freeze(targets))
  }

  async launch(request: ApplicationLaunchRequest): Promise<ApplicationControlResult<ApplicationSession>> {
    if (!request?.target?.kind) {
      return applicationFailure("INVALID_ARGUMENT", "A launch request with a target is required.")
    }
    const adapter = this.adapters.get(request.target.kind)
    if (!adapter) return applicationFailure("UNSUPPORTED", `No adapter is registered for '${request.target.kind}'.`)
    const supported = requireCapability(adapter, "launch")
    if (!supported.ok) return supported

    const launched = await adapter.launch(request)
    if (launched.ok) this.sessions.set(launched.value.id, adapter)
    return launched
  }

  async connect(sessionId: string): Promise<ApplicationControlResult<ApplicationSession>> {
    const routed = this.route(sessionId)
    if (!routed.ok) return routed
    const supported = requireCapability(routed.value, "connect")
    if (!supported.ok) return supported
    return routed.value.connect(sessionId)
  }

  async observe(sessionId: string): Promise<ApplicationControlResult<ApplicationObservation>> {
    const routed = this.route(sessionId)
    if (!routed.ok) return routed
    const supported = requireCapability(routed.value, "observe")
    if (!supported.ok) return supported
    return routed.value.observe(sessionId)
  }

  async interact(sessionId: string, input: string): Promise<ApplicationControlResult<ApplicationObservation>> {
    if (typeof input !== "string") return applicationFailure("INVALID_ARGUMENT", "Interaction input must be a string.")
    const routed = this.route(sessionId)
    if (!routed.ok) return routed
    const supported = requireCapability(routed.value, "interact")
    if (!supported.ok) return supported
    return routed.value.interact(sessionId, input)
  }

  async verify(sessionId: string, expected: string): Promise<ApplicationControlResult<ApplicationVerification>> {
    if (typeof expected !== "string" || !expected.trim()) {
      return applicationFailure("INVALID_ARGUMENT", "An expected observation is required.")
    }
    const routed = this.route(sessionId)
    if (!routed.ok) return routed
    const supported = requireCapability(routed.value, "verify")
    if (!supported.ok) return supported
    return routed.value.verify(sessionId, expected)
  }

  async captureEvidence(sessionId: string): Promise<ApplicationControlResult<ApplicationEvidence>> {
    const routed = this.route(sessionId)
    if (!routed.ok) return routed
    const supported = requireCapability(routed.value, "capture-evidence")
    if (!supported.ok) return supported
    return routed.value.captureEvidence(sessionId)
  }

  async navigate(sessionId: string, location: string): Promise<ApplicationControlResult<ApplicationObservation>> {
    if (typeof location !== "string" || !location.trim()) {
      return applicationFailure("INVALID_ARGUMENT", "A navigation location is required.")
    }
    const routed = this.route(sessionId)
    if (!routed.ok) return routed
    const adapter = routed.value
    const supported = requireCapability(adapter, "navigate")
    if (!supported.ok) return supported
    if (typeof adapter.navigate !== "function") {
      return applicationFailure("UNSUPPORTED", "This adapter does not implement navigation.")
    }
    return adapter.navigate(sessionId, location)
  }

  async cleanup(sessionId: string): Promise<ApplicationControlResult<void>> {
    const routed = this.route(sessionId)
    if (!routed.ok) return routed
    const supported = requireCapability(routed.value, "cleanup")
    if (!supported.ok) return supported
    const cleaned = await routed.value.cleanup(sessionId)
    if (cleaned.ok) this.sessions.delete(sessionId)
    return cleaned
  }

  private route(sessionId: string): ApplicationControlResult<ApplicationControlAdapter> {
    if (typeof sessionId !== "string" || !sessionId.trim()) {
      return applicationFailure("INVALID_ARGUMENT", "A session ID is required.")
    }
    const adapter = this.sessions.get(sessionId)
    if (!adapter) return applicationFailure("SESSION_NOT_FOUND", `Session '${sessionId}' is not active.`)
    return applicationSuccess(adapter)
  }
}

function requireCapability(
  adapter: ApplicationControlAdapter,
  capability: ApplicationCapability,
): ApplicationControlResult<void> {
  if (!adapter.capabilities.includes(capability)) {
    return applicationFailure("UNSUPPORTED", `'${adapter.kind}' does not support '${capability}'.`)
  }
  return applicationSuccess(undefined)
}
