import { appendFile, mkdir, readFile } from "node:fs/promises"
import path from "node:path"
import {
  specFailure,
  specSuccess,
  type SpecEventPort,
  type SpecOperationEvent,
  type SpecResult,
} from "../../core/spec/contracts.ts"

export class SpecEventJournal implements SpecEventPort {
  private readonly file: string

  constructor(rootDir: string) {
    this.file = path.join(rootDir, "specs", ".cardinal", "events.jsonl")
  }

  async append(event: SpecOperationEvent): Promise<SpecResult<void>> {
    if (
      !event ||
      typeof event.operationId !== "string" ||
      !event.operationId.trim() ||
      typeof event.specId !== "string" ||
      !event.specId.trim() ||
      typeof event.type !== "string" ||
      typeof event.at !== "string" ||
      Number.isNaN(Date.parse(event.at))
    ) {
      return specFailure("VALIDATION_FAILED", "An event requires an operation ID, spec ID, type, and timestamp.")
    }

    try {
      await mkdir(path.dirname(this.file), { recursive: true })
      await appendFile(this.file, `${JSON.stringify(event)}\n`, "utf8")
      return specSuccess(undefined)
    } catch (error) {
      return specFailure("STORAGE_ERROR", `Could not append the spec event: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  async list(specId?: string): Promise<SpecResult<readonly SpecOperationEvent[]>> {
    let content: string
    try {
      content = await readFile(this.file, "utf8")
    } catch (error) {
      if (isErrno(error, "ENOENT")) return specSuccess(Object.freeze([]))
      return specFailure("STORAGE_ERROR", `Could not read the spec event history: ${message(error)}`)
    }

    const events: SpecOperationEvent[] = []
    const lines = content.split(/\r?\n/)
    for (let index = 0; index < lines.length; index += 1) {
      if (!lines[index].trim()) continue
      try {
        const event = JSON.parse(lines[index]) as SpecOperationEvent
        if (!event || typeof event.specId !== "string" || typeof event.operationId !== "string") {
          throw new Error("missing event identity")
        }
        if (!specId || event.specId === specId) events.push(event)
      } catch (error) {
        return specFailure(
          "STORAGE_ERROR",
          `Invalid spec event at line ${index + 1}: ${message(error)}`,
        )
      }
    }

    return specSuccess(Object.freeze(events))
  }
}

function isErrno(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === code
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
