import { readdir, readFile, stat } from "node:fs/promises"
import path from "node:path"
import type { NativeCodeReaderPort } from "../../core/code-intelligence/contracts.ts"

const DEFAULT_IGNORED_DIRECTORIES = Object.freeze([
  ".git",
  ".codegraph",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".cache",
  ".next",
  "target",
])

export interface NativeCodeReaderOptions {
  readonly ignoredDirectories?: readonly string[]
  readonly maxFiles?: number
  readonly maxBytes?: number
}

export class NativeCodeReader implements NativeCodeReaderPort {
  private readonly ignored: ReadonlySet<string>
  private readonly maxFiles: number
  private readonly maxBytes: number

  constructor(options: NativeCodeReaderOptions = {}) {
    this.ignored = new Set(options.ignoredDirectories ?? DEFAULT_IGNORED_DIRECTORIES)
    this.maxFiles = options.maxFiles ?? 2000
    this.maxBytes = options.maxBytes ?? 1_000_000
  }

  async listFiles(projectRoot: string): Promise<readonly string[]> {
    const files: string[] = []
    await this.walk(projectRoot, files)
    return Object.freeze(files)
  }

  async readFile(filePath: string): Promise<string> {
    try {
      const info = await stat(filePath)
      if (!info.isFile() || info.size > this.maxBytes) return ""
      return await readFile(filePath, "utf8")
    } catch {
      return ""
    }
  }

  private async walk(directory: string, files: string[]): Promise<void> {
    if (files.length >= this.maxFiles) return
    let entries
    try {
      entries = await readdir(directory, { withFileTypes: true })
    } catch {
      return
    }

    for (const entry of entries) {
      if (files.length >= this.maxFiles) return
      const fullPath = path.join(directory, entry.name)
      if (entry.isDirectory()) {
        if (!this.ignored.has(entry.name)) await this.walk(fullPath, files)
      } else if (entry.isFile()) {
        files.push(fullPath)
      }
    }
  }
}
