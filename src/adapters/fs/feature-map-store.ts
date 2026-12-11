import { randomUUID } from "node:crypto"
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import {
  featureMapFailure,
  featureMapSuccess,
  type FeatureMapResult,
  type FeatureMapStore,
} from "../../core/feature-map/contracts.ts"

export class FeatureMapFileStore implements FeatureMapStore {
  private readonly file: string

  constructor(rootDir: string) {
    this.file = path.join(rootDir, "feature-map.yaml")
  }

  async read(): Promise<FeatureMapResult<string | undefined>> {
    try {
      return featureMapSuccess(await readFile(this.file, "utf8"))
    } catch (error) {
      if (isErrno(error, "ENOENT")) return featureMapSuccess(undefined)
      return featureMapFailure("STORAGE_ERROR", `Could not read feature-map.yaml: ${message(error)}`)
    }
  }

  async write(content: string): Promise<FeatureMapResult<void>> {
    const temporary = `${this.file}.${randomUUID()}.tmp`
    try {
      await mkdir(path.dirname(this.file), { recursive: true })
      await writeFile(temporary, content, "utf8")
      await rename(temporary, this.file)
      return featureMapSuccess(undefined)
    } catch (error) {
      await rm(temporary, { force: true })
      return featureMapFailure("STORAGE_ERROR", `Could not write feature-map.yaml: ${message(error)}`)
    }
  }
}

function isErrno(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === code
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
