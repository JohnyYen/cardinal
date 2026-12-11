import {
  codeIntelligenceFailure,
  codeIntelligenceSuccess,
  type CodeExplorationRequest,
  type CodeExplorationResult,
  type CodeGraphPort,
  type CodeIntelligenceResult,
  type CodeIntelligenceStatus,
  type NativeCodeReaderPort,
} from "./contracts.ts"
import { exploreNatively, validateCodeExplorationRequest } from "./native-fallback.ts"

export class CodeIntelligenceService {
  private readonly codeGraph?: CodeGraphPort
  private readonly nativeReader: NativeCodeReaderPort

  constructor(codeGraph: CodeGraphPort | undefined, nativeReader: NativeCodeReaderPort) {
    this.codeGraph = codeGraph
    this.nativeReader = nativeReader
  }

  async status(projectRoot: string): Promise<CodeIntelligenceResult<CodeIntelligenceStatus>> {
    if (typeof projectRoot !== "string" || !projectRoot.trim()) {
      return codeIntelligenceFailure("INVALID_ARGUMENT", "A project root is required.")
    }
    if (!this.codeGraph) {
      return codeIntelligenceSuccess({
        available: false,
        initialized: false,
        root: projectRoot,
        reason: "CodeGraph is not configured.",
      })
    }

    const detected = await this.codeGraph.detect()
    if (!detected.ok || !detected.value.available) {
      return codeIntelligenceSuccess({
        available: false,
        initialized: false,
        root: projectRoot,
        ...(detected.ok && detected.value.version ? { version: detected.value.version } : {}),
        reason: detected.ok ? detected.value.reason ?? "CodeGraph is not available." : detected.error.message,
      })
    }

    const project = await this.codeGraph.status(projectRoot)
    if (!project.ok) {
      return codeIntelligenceSuccess({
        available: true,
        initialized: false,
        root: projectRoot,
        version: detected.value.version,
        reason: project.error.message,
      })
    }

    return codeIntelligenceSuccess({
      available: true,
      initialized: project.value.initialized,
      root: projectRoot,
      version: detected.value.version,
      ...(project.value.initialized
        ? project.value.summary
          ? { reason: project.value.summary }
          : {}
        : { reason: "CodeGraph is not initialized." }),
    })
  }

  async initialize(projectRoot: string): Promise<CodeIntelligenceResult<{ initialized: boolean; output: string }>> {
    if (typeof projectRoot !== "string" || !projectRoot.trim()) {
      return codeIntelligenceFailure("INVALID_ARGUMENT", "A project root is required.")
    }
    if (!this.codeGraph) {
      return codeIntelligenceFailure("CODEGRAPH_UNAVAILABLE", "CodeGraph is not configured.")
    }
    return this.codeGraph.initialize(projectRoot)
  }

  async explore(request: CodeExplorationRequest): Promise<CodeIntelligenceResult<CodeExplorationResult>> {
    const valid = validateCodeExplorationRequest(request)
    if (!valid.ok) return valid
    const normalized: CodeExplorationRequest = Object.freeze({
      projectRoot: valid.value.projectRoot,
      query: valid.value.query,
      maxFiles: valid.value.maxFiles,
      limit: valid.value.limit,
    })

    const status = await this.status(normalized.projectRoot)
    if (status.ok && status.value.available && status.value.initialized && this.codeGraph) {
      const result = await this.codeGraph.explore(normalized)
      if (result.ok && result.value.length > 0) {
        return codeIntelligenceSuccess(
          Object.freeze({ source: "codegraph", request: normalized, entries: result.value }),
        )
      }
      const notice = result.ok
        ? "CodeGraph returned no matches; using native fallback."
        : `CodeGraph query failed: ${result.error.message}; using native fallback.`
      return this.native(normalized, notice)
    }

    const notice = !status.ok ? status.error.message : status.value.reason ?? "CodeGraph is not available."
    return this.native(normalized, `${notice} Using native fallback.`)
  }

  private async native(
    request: CodeExplorationRequest,
    notice: string,
  ): Promise<CodeIntelligenceResult<CodeExplorationResult>> {
    const result = await exploreNatively(request, this.nativeReader)
    if (!result.ok) return result
    return codeIntelligenceSuccess(
      Object.freeze({
        source: "native",
        request,
        entries: result.value,
        notice,
      }),
    )
  }
}
