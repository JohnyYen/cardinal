import { spawn } from "node:child_process"
import {
  codeIntelligenceFailure,
  codeIntelligenceSuccess,
  type CodeExplorationEntry,
  type CodeExplorationRequest,
  type CodeGraphCommandResult,
  type CodeGraphCommandRunnerPort,
  type CodeGraphDetection,
  type CodeGraphPort,
  type CodeGraphProjectStatus,
  type CodeIntelligenceResult,
} from "../../core/code-intelligence/contracts.ts"

export interface CodeGraphCliAdapterOptions {
  readonly command?: string
  readonly runner?: CodeGraphCommandRunnerPort
  readonly timeoutMs?: number
}

export class CodeGraphCliAdapter implements CodeGraphPort {
  private readonly runner: CodeGraphCommandRunnerPort

  constructor(options: CodeGraphCliAdapterOptions = {}) {
    this.runner =
      options.runner ?? new NodeCodeGraphCommandRunner(options.command ?? "codegraph", options.timeoutMs ?? 30000)
  }

  async detect(): Promise<CodeIntelligenceResult<CodeGraphDetection>> {
    const result = await this.runner.run(["--version"], { cwd: process.cwd() })
    if (!result.ok) return codeIntelligenceSuccess({ available: false, reason: result.error.message })
    if (result.value.exitCode !== 0) {
      return codeIntelligenceSuccess({
        available: false,
        reason: result.value.stderr.trim() || result.value.stdout.trim() || "CodeGraph version check failed.",
      })
    }
    const version = result.value.stdout.trim().match(/\d+\.\d+\.\d+/)?.[0]
    return codeIntelligenceSuccess({ available: true, ...(version ? { version } : {}) })
  }

  async status(projectRoot: string): Promise<CodeIntelligenceResult<CodeGraphProjectStatus>> {
    const result = await this.runner.run(["status", "--json", projectRoot], { cwd: projectRoot })
    if (!result.ok) return codeIntelligenceSuccess({ initialized: false, summary: result.error.message })
    if (result.value.exitCode !== 0) {
      return codeIntelligenceSuccess({
        initialized: false,
        summary: result.value.stderr.trim() || result.value.stdout.trim() || "CodeGraph status failed.",
      })
    }

    const parsed = parseJson(result.value.stdout)
    if (!isRecord(parsed)) {
      return codeIntelligenceSuccess({ initialized: false, summary: "CodeGraph returned an unreadable status." })
    }

    const files = numberFrom(parsed.files ?? nested(parsed, "stats", "files"))
    const symbols = numberFrom(parsed.symbols ?? nested(parsed, "stats", "symbols"))
    const version = typeof parsed.version === "string" ? parsed.version : undefined
    const initialized = parsed.initialized === true
    const summary = initialized
      ? [`CodeGraph${version ? ` ${version}` : ""}`, files === undefined ? undefined : `${files} files`, symbols === undefined ? undefined : `${symbols} symbols`]
          .filter(Boolean)
          .join(": ")
      : undefined

    return codeIntelligenceSuccess({
      initialized,
      ...(files === undefined ? {} : { files }),
      ...(symbols === undefined ? {} : { symbols }),
      ...(summary ? { summary } : {}),
    })
  }

  async initialize(projectRoot: string): Promise<CodeIntelligenceResult<{ initialized: boolean; output: string }>> {
    const result = await this.runner.run(["init", "-y", projectRoot], { cwd: projectRoot })
    if (!result.ok) return result
    if (result.value.exitCode !== 0) {
      return codeIntelligenceFailure(
        "COMMAND_FAILED",
        result.value.stderr.trim() || result.value.stdout.trim() || "CodeGraph initialization failed.",
      )
    }
    const output = [result.value.stdout, result.value.stderr].filter((text) => text.trim()).join("\n").trim()
    return codeIntelligenceSuccess({ initialized: true, output })
  }

  async explore(request: CodeExplorationRequest): Promise<CodeIntelligenceResult<readonly CodeExplorationEntry[]>> {
    const limit = request.limit ?? 10
    const maxFiles = request.maxFiles ?? 20
    const query = await this.runner.run(
      ["query", request.query, "--path", request.projectRoot, "--limit", String(limit), "--json"],
      { cwd: request.projectRoot },
    )

    if (query.ok && query.value.exitCode === 0) {
      const parsed = parseJson(query.value.stdout)
      if (Array.isArray(parsed)) {
        const entries = parsed.map(normalizeQueryEntry).filter(Boolean)
        if (entries.length > 0) return codeIntelligenceSuccess(Object.freeze(entries))
      }
    }

    const explored = await this.runner.run(
      ["explore", request.query, "--path", request.projectRoot, "--max-files", String(maxFiles)],
      { cwd: request.projectRoot },
    )
    if (!explored.ok) return explored
    if (explored.value.exitCode !== 0) {
      return codeIntelligenceFailure(
        "COMMAND_FAILED",
        explored.value.stderr.trim() || explored.value.stdout.trim() || "CodeGraph exploration failed.",
      )
    }

    const text = explored.value.stdout.trim()
    if (!text) return codeIntelligenceSuccess(Object.freeze([]))
    return codeIntelligenceSuccess(
      Object.freeze([{ path: request.projectRoot, excerpt: text.slice(0, 4000) }]),
    )
  }
}

class NodeCodeGraphCommandRunner implements CodeGraphCommandRunnerPort {
  private readonly command: string
  private readonly timeoutMs: number

  constructor(command: string, timeoutMs: number) {
    this.command = command
    this.timeoutMs = timeoutMs
  }

  run(args: readonly string[], options: { readonly cwd: string }): Promise<CodeIntelligenceResult<CodeGraphCommandResult>> {
    return new Promise((resolve) => {
      const child = spawn(this.command, [...args], {
        cwd: options.cwd,
        stdio: ["ignore", "pipe", "pipe"],
      })
      let stdout = ""
      let stderr = ""
      let settled = false
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        child.kill("SIGTERM")
        resolve(codeIntelligenceFailure("COMMAND_FAILED", `CodeGraph command timed out after ${this.timeoutMs}ms.`))
      }, this.timeoutMs)

      const finish = (result: CodeIntelligenceResult<CodeGraphCommandResult>) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(result)
      }

      child.stdout.on("data", (chunk) => {
        stdout = `${stdout}${String(chunk)}`.slice(-200_000)
      })
      child.stderr.on("data", (chunk) => {
        stderr = `${stderr}${String(chunk)}`.slice(-20_000)
      })
      child.on("error", (error) => finish(codeIntelligenceFailure("COMMAND_FAILED", error.message)))
      child.on("close", (exitCode) =>
        finish(codeIntelligenceSuccess({ stdout, stderr, exitCode: exitCode ?? -1 })),
      )
    })
  }
}

function normalizeQueryEntry(value: unknown): CodeExplorationEntry | undefined {
  if (!isRecord(value)) return undefined
  const node = isRecord(value.node) ? value.node : value
  const location = isRecord(node.location) ? node.location : {}
  const file = node.filePath ?? node.path ?? node.file ?? location.file ?? location.path
  if (typeof file !== "string" || !file.trim()) return undefined

  const line = numberFrom(node.line ?? node.startLine ?? location.line)
  const symbol = stringFrom(node.name ?? node.symbol)
  const kind = stringFrom(node.kind)
  const detail = stringFrom(node.signature ?? node.snippet) ?? [kind, symbol].filter(Boolean).join(" ")
  return Object.freeze({
    path: file,
    ...(line === undefined ? {} : { line }),
    ...(symbol ? { symbol } : {}),
    excerpt: (detail || symbol || file).slice(0, 400),
  })
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function nested(record: Record<string, unknown>, parent: string, child: string): unknown {
  const container = record[parent]
  return isRecord(container) ? container[child] : undefined
}

function numberFrom(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

function stringFrom(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
