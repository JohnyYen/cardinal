import { createHash, randomUUID } from "node:crypto"
import { cp, mkdir, open, readdir, readFile, rename, rm, stat, unlink, writeFile } from "node:fs/promises"
import path from "node:path"
import {
  SPEC_DIRECTORIES,
  SPEC_DOCUMENT_FILES,
  SPEC_DOCUMENT_KINDS,
  SPEC_LIFECYCLES,
  specFailure,
  specSuccess,
  type SpecDocumentKind,
  type SpecDocumentRecord,
  type SpecLifecycle,
  type SpecLocation,
  type SpecRecord,
  type SpecResult,
} from "../../core/spec/contracts.ts"
import type { SpecFileStore as SpecFileStoreContract } from "../../core/spec/contracts.ts"

interface LocatedSpec {
  readonly lifecycle: SpecLifecycle
  readonly absolute: string
  readonly relative: string
}

export class SpecFileStore implements SpecFileStoreContract {
  private readonly specsRoot: string
  private readonly metadataRoot: string
  private readonly locksRoot: string

  constructor(rootDir: string) {
    this.specsRoot = path.join(rootDir, "specs")
    this.metadataRoot = path.join(this.specsRoot, ".cardinal")
    this.locksRoot = path.join(this.metadataRoot, "locks")
  }

  async ensureLayout(): Promise<SpecResult<void>> {
    try {
      for (const lifecycle of SPEC_LIFECYCLES) {
        await mkdir(path.join(this.specsRoot, SPEC_DIRECTORIES[lifecycle]), { recursive: true })
      }
      await mkdir(this.locksRoot, { recursive: true })
      return specSuccess(undefined)
    } catch (error) {
      return specFailure("STORAGE_ERROR", `Could not create the spec layout: ${message(error)}`)
    }
  }

  async list(): Promise<SpecResult<readonly SpecLocation[]>> {
    const layout = await this.ensureLayout()
    if (!layout.success) return layout

    try {
      const locations: SpecLocation[] = []
      for (const lifecycle of SPEC_LIFECYCLES) {
        const entries = await readdir(path.join(this.specsRoot, SPEC_DIRECTORIES[lifecycle]), { withFileTypes: true })
        for (const entry of entries) {
          if (!entry.isDirectory() || entry.name.startsWith(".")) continue
          locations.push(
            Object.freeze({
              id: entry.name,
              lifecycle,
              directory: this.relativeFor(lifecycle, entry.name),
            }),
          )
        }
      }
      return specSuccess(Object.freeze(locations.sort((left, right) => left.id.localeCompare(right.id))))
    } catch (error) {
      return specFailure("STORAGE_ERROR", `Could not list specs: ${message(error)}`)
    }
  }

  async read(specId: string): Promise<SpecResult<SpecRecord>> {
    const invalid = this.validateId(specId)
    if (invalid) return invalid
    const located = await this.locate(specId)
    if (!located.success) return located

    try {
      const entries = await readdir(located.data.absolute, { withFileTypes: true })
      const documents: Partial<Record<SpecDocumentKind, SpecDocumentRecord>> = {}
      const extraEntries: string[] = []

      for (const entry of entries) {
        const kind = SPEC_DOCUMENT_KINDS.find((candidate) => SPEC_DOCUMENT_FILES[candidate] === entry.name)
        if (!entry.isFile() || !kind) {
          extraEntries.push(entry.name)
          continue
        }
        const content = await readFile(path.join(located.data.absolute, entry.name), "utf8")
        documents[kind] = Object.freeze({ content, hash: hash(content) })
      }

      return specSuccess(
        Object.freeze({
          id: specId,
          lifecycle: located.data.lifecycle,
          directory: located.data.relative,
          documents: Object.freeze(documents),
          extraEntries: Object.freeze(extraEntries.sort()),
        }),
      )
    } catch (error) {
      return specFailure("STORAGE_ERROR", `Could not read spec '${specId}': ${message(error)}`)
    }
  }

  async create(input: {
    readonly id: string
    readonly documents: Readonly<Record<SpecDocumentKind, string>>
  }): Promise<SpecResult<SpecLocation>> {
    const invalid = this.validateId(input?.id)
    if (invalid) return invalid
    if (
      !input.documents ||
      SPEC_DOCUMENT_KINDS.some((kind) => typeof input.documents[kind] !== "string")
    ) {
      return specFailure("VALIDATION_FAILED", "Both spec.md and phases.md content are required.")
    }

    const layout = await this.ensureLayout()
    if (!layout.success) return layout
    const existing = await this.locate(input.id)
    if (existing.success) return specFailure("SPEC_ALREADY_EXISTS", `Spec '${input.id}' already exists.`)
    if (existing.error.code !== "SPEC_NOT_FOUND") return existing

    const target = this.absoluteFor("new", input.id)
    let createdDirectory = false
    try {
      await mkdir(target)
      createdDirectory = true
      for (const kind of SPEC_DOCUMENT_KINDS) {
        await writeFile(path.join(target, SPEC_DOCUMENT_FILES[kind]), input.documents[kind], { flag: "wx" })
      }
      return specSuccess(this.location("new", input.id))
    } catch (error) {
      if (createdDirectory) await rm(target, { recursive: true, force: true })
      if (isErrno(error, "EEXIST")) return specFailure("SPEC_ALREADY_EXISTS", `Spec '${input.id}' already exists.`)
      return specFailure("STORAGE_ERROR", `Could not create spec '${input.id}': ${message(error)}`)
    }
  }

  async writeDocument(
    specId: string,
    document: SpecDocumentKind,
    content: string,
    expectedHash: string,
  ): Promise<SpecResult<SpecDocumentRecord>> {
    const invalid = this.validateId(specId)
    if (invalid) return invalid
    if (!SPEC_DOCUMENT_KINDS.includes(document) || typeof content !== "string" || !expectedHash) {
      return specFailure("VALIDATION_FAILED", "A valid document, content, and expected hash are required.")
    }

    const located = await this.locate(specId)
    if (!located.success) return located
    const target = path.join(located.data.absolute, SPEC_DOCUMENT_FILES[document])

    try {
      const current = await readFile(target, "utf8")
      if (hash(current) !== expectedHash) {
        return specFailure("CONCURRENT_MODIFICATION", `Document '${document}' changed since it was read.`)
      }
      const temporary = path.join(located.data.absolute, `.${SPEC_DOCUMENT_FILES[document]}.${randomUUID()}.tmp`)
      try {
        await writeFile(temporary, content, { flag: "wx" })
        await rename(temporary, target)
      } catch (error) {
        await rm(temporary, { force: true })
        throw error
      }
      return specSuccess(Object.freeze({ content, hash: hash(content) }))
    } catch (error) {
      if (isErrno(error, "ENOENT")) return specFailure("SPEC_NOT_FOUND", `Document '${document}' does not exist.`)
      return specFailure("STORAGE_ERROR", `Could not update '${document}': ${message(error)}`)
    }
  }

  async move(specId: string, from: SpecLifecycle, to: SpecLifecycle): Promise<SpecResult<SpecLocation>> {
    const invalid = this.validateId(specId)
    if (invalid) return invalid
    if (!SPEC_LIFECYCLES.includes(from) || !SPEC_LIFECYCLES.includes(to)) {
      return specFailure("LIFECYCLE_CONFLICT", "Both source and target lifecycles must be valid.")
    }

    const located = await this.locate(specId)
    if (!located.success) return located
    if (located.data.lifecycle !== from) {
      return specFailure("LIFECYCLE_CONFLICT", `Spec '${specId}' is in '${located.data.lifecycle}', not '${from}'.`)
    }

    const target = this.absoluteFor(to, specId)
    if (await exists(target)) {
      return specFailure("LIFECYCLE_CONFLICT", `Target '${to}' already contains spec '${specId}'.`)
    }

    try {
      await rename(located.data.absolute, target)
    } catch (error) {
      if (!isErrno(error, "EXDEV")) {
        return specFailure("STORAGE_ERROR", `Could not move spec '${specId}': ${message(error)}`)
      }
      try {
        await cp(located.data.absolute, target, { recursive: true })
        await rm(located.data.absolute, { recursive: true, force: true })
      } catch (fallbackError) {
        await rm(target, { recursive: true, force: true })
        return specFailure("STORAGE_ERROR", `Could not move spec '${specId}': ${message(fallbackError)}`)
      }
    }

    const verified = await this.verifyDocuments(target)
    if (!verified) {
      await rename(target, located.data.absolute).catch(() => undefined)
      return specFailure("RECOVERY_REQUIRED", `Move of '${specId}' could not be verified.`)
    }

    return specSuccess(this.location(to, specId))
  }

  async withLock<T>(specId: string, action: () => Promise<SpecResult<T>>): Promise<SpecResult<T>> {
    const invalid = this.validateId(specId)
    if (invalid) return invalid
    const layout = await this.ensureLayout()
    if (!layout.success) return layout

    const lockPath = path.join(this.locksRoot, `${specId}.lock`)
    let handle: Awaited<ReturnType<typeof open>> | undefined
    try {
      try {
        handle = await open(lockPath, "wx")
      } catch (error) {
        if (isErrno(error, "EEXIST")) {
          return specFailure("LIFECYCLE_CONFLICT", `Spec '${specId}' has an active operation lock.`)
        }
        return specFailure("STORAGE_ERROR", `Could not acquire the lock for '${specId}': ${message(error)}`)
      }
      await handle.write(JSON.stringify({ pid: process.pid, acquiredAt: new Date().toISOString() }))

      try {
        return await action()
      } catch (error) {
        return specFailure("STORAGE_ERROR", `Locked operation failed for '${specId}': ${message(error)}`)
      }
    } finally {
      if (handle) {
        await handle.close().catch(() => undefined)
        await unlink(lockPath).catch(() => undefined)
      }
    }
  }

  private async locate(specId: string): Promise<SpecResult<LocatedSpec>> {
    const matches: LocatedSpec[] = []
    for (const lifecycle of SPEC_LIFECYCLES) {
      const absolute = this.absoluteFor(lifecycle, specId)
      try {
        if ((await stat(absolute)).isDirectory()) matches.push({ lifecycle, absolute, relative: this.relativeFor(lifecycle, specId) })
      } catch (error) {
        if (!isErrno(error, "ENOENT")) {
          return specFailure("STORAGE_ERROR", `Could not inspect spec '${specId}': ${message(error)}`)
        }
      }
    }

    if (matches.length === 0) return specFailure("SPEC_NOT_FOUND", `Spec '${specId}' was not found.`)
    if (matches.length > 1) {
      return specFailure(
        "LIFECYCLE_CONFLICT",
        `Spec '${specId}' exists in multiple lifecycle directories: ${matches.map((match) => match.lifecycle).join(", ")}.`,
      )
    }
    return specSuccess(matches[0])
  }

  private validateId(specId: unknown): SpecResult<never> | undefined {
    if (typeof specId !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(specId)) {
      return specFailure("INVALID_SPEC_ID", "Spec IDs must be lowercase kebab-case and at most 64 characters.")
    }
    return undefined
  }

  private absoluteFor(lifecycle: SpecLifecycle, specId: string): string {
    return path.join(this.specsRoot, SPEC_DIRECTORIES[lifecycle], specId)
  }

  private relativeFor(lifecycle: SpecLifecycle, specId: string): string {
    return path.posix.join("specs", SPEC_DIRECTORIES[lifecycle], specId)
  }

  private location(lifecycle: SpecLifecycle, specId: string): SpecLocation {
    return Object.freeze({ id: specId, lifecycle, directory: this.relativeFor(lifecycle, specId) })
  }

  private async verifyDocuments(directory: string): Promise<boolean> {
    for (const kind of SPEC_DOCUMENT_KINDS) {
      try {
        if (!(await stat(path.join(directory, SPEC_DOCUMENT_FILES[kind]))).isFile()) return false
      } catch {
        return false
      }
    }
    return true
  }
}

function hash(content: string): string {
  return createHash("sha256").update(content).digest("hex")
}

async function exists(target: string): Promise<boolean> {
  try {
    await stat(target)
    return true
  } catch {
    return false
  }
}

function isErrno(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === code
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
