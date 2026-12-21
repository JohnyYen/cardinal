import { randomUUID } from "node:crypto"
import { mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import {
  createExecutionEvent,
  createExecutionSnapshot,
  type ExecutionEvent,
  type ExecutionSnapshot,
  type ExecutionSnapshotInput,
} from "../../core/execution/snapshot.ts"
import {
  executionStateFailure,
  executionStateSuccess,
  type ExecutionStatePort,
  type ExecutionStateResult,
} from "../../core/execution/state.ts"

const EXECUTION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/
const SNAPSHOT_FILE = "snapshot.json"
const JOURNAL_FILE = "events.jsonl"
const LOCK_DIRECTORY = ".lock"
const OWNER_FILE = "owner.json"

export interface FileExecutionStateStoreOptions {
  readonly staleLockMs?: number
  readonly lockTimeoutMs?: number
}

export class FileExecutionStateStore implements ExecutionStatePort {
  private readonly root: string
  private readonly staleLockMs: number
  private readonly lockTimeoutMs: number

  constructor(rootDir: string, options: FileExecutionStateStoreOptions = {}) {
    this.root = path.join(rootDir, ".cardinal", "execution")
    this.staleLockMs = options.staleLockMs ?? 60_000
    this.lockTimeoutMs = options.lockTimeoutMs ?? 2_000
  }

  async read(executionId: string): Promise<ExecutionStateResult<ExecutionSnapshot | undefined>> {
    const invalid = validateExecutionId(executionId)
    if (invalid) return invalid

    let content: string
    try {
      content = await readFile(this.snapshotFile(executionId), "utf8")
    } catch (error) {
      if (isErrno(error, "ENOENT")) return executionStateSuccess(undefined)
      return executionStateFailure("STORAGE_ERROR", `Could not read the execution snapshot: ${message(error)}`)
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(content)
    } catch (error) {
      return executionStateFailure("CORRUPT_SNAPSHOT", `The execution snapshot is not valid JSON: ${message(error)}`)
    }

    const snapshot = createExecutionSnapshot(parsed as ExecutionSnapshotInput)
    if (!snapshot.ok) {
      return executionStateFailure("CORRUPT_SNAPSHOT", `The execution snapshot is invalid: ${snapshot.error.message}`)
    }
    if (snapshot.value.id !== executionId) {
      return executionStateFailure(
        "CORRUPT_SNAPSHOT",
        `The execution snapshot belongs to '${snapshot.value.id}', not '${executionId}'.`,
      )
    }
    return executionStateSuccess(snapshot.value)
  }

  async write(snapshot: ExecutionSnapshot): Promise<ExecutionStateResult<void>> {
    const normalized = createExecutionSnapshot(snapshot)
    if (!normalized.ok) return executionStateFailure("INVALID_ARGUMENT", normalized.error.message)

    const executionId = normalized.value.id
    const invalid = validateExecutionId(executionId)
    if (invalid) return invalid

    return this.withLock(executionId, async () => {
      const existing = await this.read(executionId)
      if (!existing.ok) return existing
      if (
        existing.value &&
        existing.value.recovery.lastEventSequence > normalized.value.recovery.lastEventSequence
      ) {
        return executionStateFailure(
          "CONFLICT",
          `The stored snapshot is at event sequence ${existing.value.recovery.lastEventSequence}; refusing to regress to ${normalized.value.recovery.lastEventSequence}.`,
        )
      }

      try {
        await writeFileDurably(this.snapshotFile(executionId), `${JSON.stringify(normalized.value, null, 2)}\n`)
      } catch (error) {
        return executionStateFailure("STORAGE_ERROR", `Could not write the execution snapshot: ${message(error)}`)
      }
      return executionStateSuccess(undefined)
    })
  }

  async append(event: ExecutionEvent): Promise<ExecutionStateResult<void>> {
    const normalized = createExecutionEvent(event)
    if (!normalized.ok) return executionStateFailure("INVALID_ARGUMENT", normalized.error.message)

    const executionId = normalized.value.executionId
    const invalid = validateExecutionId(executionId)
    if (invalid) return invalid

    return this.withLock(executionId, async () => {
      const history = await this.list(executionId)
      if (!history.ok) return history

      const existing = history.value.find((item) => item.id === normalized.value.id)
      if (existing) {
        return canonical(existing) === canonical(normalized.value)
          ? executionStateSuccess(undefined)
          : executionStateFailure("CONFLICT", `Event '${normalized.value.id}' already exists with different content.`)
      }

      const lastSequence = history.value.reduce((last, item) => Math.max(last, item.sequence), 0)
      if (normalized.value.sequence !== lastSequence + 1) {
        return executionStateFailure(
          "CONFLICT",
          `Expected event sequence ${lastSequence + 1} but received ${normalized.value.sequence}.`,
        )
      }

      try {
        await appendFileDurably(this.journalFile(executionId), `${JSON.stringify(normalized.value)}\n`)
      } catch (error) {
        return executionStateFailure("STORAGE_ERROR", `Could not append the execution event: ${message(error)}`)
      }
      return executionStateSuccess(undefined)
    })
  }

  async list(executionId: string): Promise<ExecutionStateResult<readonly ExecutionEvent[]>> {
    const invalid = validateExecutionId(executionId)
    if (invalid) return invalid

    let content: string
    try {
      content = await readFile(this.journalFile(executionId), "utf8")
    } catch (error) {
      if (isErrno(error, "ENOENT")) return executionStateSuccess(Object.freeze([]))
      return executionStateFailure("STORAGE_ERROR", `Could not read the execution event journal: ${message(error)}`)
    }

    const events: ExecutionEvent[] = []
    const lines = content.split(/\r?\n/)
    for (let index = 0; index < lines.length; index += 1) {
      if (!lines[index].trim()) continue

      let parsed: unknown
      try {
        parsed = JSON.parse(lines[index])
      } catch (error) {
        return executionStateFailure("CORRUPT_JOURNAL", `Invalid event at line ${index + 1}: ${message(error)}`)
      }

      const event = createExecutionEvent(parsed as ExecutionEvent)
      if (!event.ok) {
        return executionStateFailure("CORRUPT_JOURNAL", `Invalid event at line ${index + 1}: ${event.error.message}`)
      }
      if (event.value.executionId !== executionId) {
        return executionStateFailure(
          "CORRUPT_JOURNAL",
          `Event at line ${index + 1} belongs to '${event.value.executionId}', not '${executionId}'.`,
        )
      }
      events.push(event.value)
    }

    return executionStateSuccess(Object.freeze(events))
  }

  async listExecutions(): Promise<ExecutionStateResult<readonly string[]>> {
    try {
      const entries = await readdir(this.root, { withFileTypes: true })
      return executionStateSuccess(
        Object.freeze(
          entries
            .filter((entry) => entry.isDirectory() && EXECUTION_ID_PATTERN.test(entry.name))
            .map((entry) => entry.name)
            .sort(),
        ),
      )
    } catch (error) {
      if (isErrno(error, "ENOENT")) return executionStateSuccess(Object.freeze([]))
      return executionStateFailure("STORAGE_ERROR", `Could not list executions: ${message(error)}`)
    }
  }

  private async withLock<T>(
    executionId: string,
    action: () => Promise<ExecutionStateResult<T>>,
  ): Promise<ExecutionStateResult<T>> {
    const directory = this.executionDirectory(executionId)
    const lock = path.join(directory, LOCK_DIRECTORY)
    const deadline = Date.now() + this.lockTimeoutMs

    try {
      await mkdir(directory, { recursive: true })
    } catch (error) {
      return executionStateFailure("STORAGE_ERROR", `Could not create the execution directory: ${message(error)}`)
    }

    for (;;) {
      let acquired = false
      try {
        await mkdir(lock)
        acquired = true
      } catch (error) {
        if (!isErrno(error, "EEXIST")) {
          return executionStateFailure("STORAGE_ERROR", `Could not acquire the execution lock: ${message(error)}`)
        }
      }

      if (!acquired) {
        if (await this.clearStaleLock(lock)) continue
        if (Date.now() >= deadline) {
          return executionStateFailure("CONFLICT", `Execution '${executionId}' is locked by another operation.`)
        }
        await delay(10)
        continue
      }

      try {
        await writeFile(
          path.join(lock, OWNER_FILE),
          JSON.stringify({ pid: process.pid, acquiredAt: new Date().toISOString() }),
          "utf8",
        )
        return await action()
      } catch (error) {
        return executionStateFailure("STORAGE_ERROR", `The locked execution operation failed: ${message(error)}`)
      } finally {
        await rm(lock, { recursive: true, force: true }).catch(() => undefined)
      }
    }
  }

  private async clearStaleLock(lock: string): Promise<boolean> {
    let ageMs = Number.NaN
    let pid: number | undefined

    try {
      const owner = JSON.parse(await readFile(path.join(lock, OWNER_FILE), "utf8")) as {
        pid?: unknown
        acquiredAt?: unknown
      }
      if (typeof owner.pid === "number" && Number.isSafeInteger(owner.pid)) pid = owner.pid
      if (typeof owner.acquiredAt === "string") ageMs = Date.now() - Date.parse(owner.acquiredAt)
    } catch {
      try {
        ageMs = Date.now() - (await stat(lock)).mtimeMs
      } catch {
        return false
      }
    }

    const expired = Number.isFinite(ageMs) && ageMs > this.staleLockMs
    const abandoned = pid !== undefined && !isProcessAlive(pid)
    if (!expired && !abandoned) return false

    try {
      await rm(lock, { recursive: true, force: true })
      return true
    } catch {
      return false
    }
  }

  private executionDirectory(executionId: string): string {
    return path.join(this.root, executionId)
  }

  private snapshotFile(executionId: string): string {
    return path.join(this.executionDirectory(executionId), SNAPSHOT_FILE)
  }

  private journalFile(executionId: string): string {
    return path.join(this.executionDirectory(executionId), JOURNAL_FILE)
  }
}

function validateExecutionId(executionId: unknown): ExecutionStateResult<never> | undefined {
  if (typeof executionId !== "string" || !EXECUTION_ID_PATTERN.test(executionId)) {
    return executionStateFailure(
      "INVALID_ARGUMENT",
      "Execution IDs must be 1-128 characters of letters, digits, dots, dashes, or underscores and start with a letter or digit.",
    )
  }
  return undefined
}

async function writeFileDurably(file: string, content: string): Promise<void> {
  const directory = path.dirname(file)
  await mkdir(directory, { recursive: true })
  const temporary = path.join(directory, `.${path.basename(file)}.${randomUUID()}.tmp`)

  const handle = await open(temporary, "wx")
  try {
    await handle.writeFile(content, "utf8")
    await handle.sync()
  } finally {
    await handle.close()
  }

  try {
    await rename(temporary, file)
  } catch (error) {
    await rm(temporary, { force: true })
    throw error
  }
  await syncDirectory(directory)
}

async function appendFileDurably(file: string, line: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  const handle = await open(file, "a")
  try {
    await handle.writeFile(line, "utf8")
    await handle.sync()
  } finally {
    await handle.close()
  }
}

async function syncDirectory(directory: string): Promise<void> {
  // Not every platform can fsync a directory; the rename is still atomic where it cannot.
  try {
    const handle = await open(directory, "r")
    try {
      await handle.sync()
    } finally {
      await handle.close()
    }
  } catch {
    return
  }
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`)
      .join(",")}}`
  }
  return JSON.stringify(value) ?? "null"
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return isErrno(error, "EPERM")
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function isErrno(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === code
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
