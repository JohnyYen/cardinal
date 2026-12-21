import { stat } from "node:fs/promises"
import path from "node:path"
import type { Result } from "../../core/result.ts"
import { FeatureMapService } from "../../core/feature-map/manager.ts"
import {
  SPEC_DIRECTORIES,
  SPEC_LIFECYCLES,
} from "../../core/spec/contracts.ts"
import { FeatureMapFileStore } from "./feature-map-store.ts"
import { SpecFileStore } from "./spec-file-store.ts"

export interface ProjectInitializationOptions {
  readonly projectName?: string
}

export interface ProjectInitializationReport {
  readonly projectRoot: string
  readonly projectName: string
  readonly created: readonly string[]
  readonly existing: readonly string[]
}

export type ProjectInitializationErrorCode =
  | "PROJECT_ROOT_INVALID"
  | "SPEC_LAYOUT_FAILED"
  | "FEATURE_MAP_FAILED"

export interface ProjectInitializationError {
  readonly code: ProjectInitializationErrorCode
  readonly message: string
}

export type ProjectInitializationResult = Result<ProjectInitializationReport, ProjectInitializationError>

/**
 * Idempotently prepares a project root for CARDINAL.
 *
 * Reuses the Spec Manager and Feature Map contracts: the Spec Manager owns the
 * lifecycle layout and the Feature Map service owns creating a valid map only
 * when none exists. Existing files and directories are never overwritten.
 */
export async function initializeProject(
  projectRoot: string,
  options: ProjectInitializationOptions = {},
): Promise<ProjectInitializationResult> {
  if (typeof projectRoot !== "string" || !projectRoot.trim()) {
    return rootFailure("A project root is required.")
  }

  const root = path.resolve(projectRoot)
  let rootEntry
  try {
    rootEntry = await stat(root)
  } catch (error) {
    if (isErrno(error, "ENOENT")) return rootFailure(`Project root '${root}' does not exist.`)
    return rootFailure(`Could not inspect project root '${root}': ${message(error)}`)
  }
  if (!rootEntry.isDirectory()) return rootFailure(`Project root '${root}' is not a directory.`)

  const projectName = options.projectName?.trim() || path.basename(root)
  if (!projectName) return rootFailure("A project name is required when the root has no directory name.")

  const specs = new SpecFileStore(root)
  const featureMapStore = new FeatureMapFileStore(root)
  const featureMap = new FeatureMapService(featureMapStore)

  const created: string[] = []
  const existing: string[] = []

  const missingSpecDirectories: string[] = []
  for (const lifecycle of SPEC_LIFECYCLES) {
    const relative = path.posix.join("specs", SPEC_DIRECTORIES[lifecycle])
    let entry
    try {
      entry = await stat(path.join(root, relative))
    } catch (error) {
      if (!isErrno(error, "ENOENT")) return specFailure(`Could not inspect '${relative}': ${message(error)}`)
      missingSpecDirectories.push(relative)
      continue
    }
    if (!entry.isDirectory()) {
      return specFailure(`'${relative}' exists but is not a directory; refusing to overwrite it.`)
    }
    existing.push(relative)
  }

  if (missingSpecDirectories.length > 0) {
    const layout = await specs.ensureLayout()
    if (!layout.success) return specFailure(layout.error.message)
    created.push(...missingSpecDirectories)
  }

  const currentMap = await featureMapStore.read()
  if (!currentMap.ok) return featureMapFailure(currentMap.error.message)
  if (currentMap.value !== undefined) {
    existing.push("feature-map.yaml")
  } else {
    const map = await featureMap.create({ project: projectName })
    if (!map.ok) return featureMapFailure(map.error.message)
    created.push("feature-map.yaml")
  }

  return {
    ok: true,
    value: Object.freeze({
      projectRoot: root,
      projectName,
      created: Object.freeze(created),
      existing: Object.freeze(existing),
    }),
  }
}

function rootFailure(message: string): ProjectInitializationResult {
  return { ok: false, error: { code: "PROJECT_ROOT_INVALID", message } }
}

function specFailure(message: string): ProjectInitializationResult {
  return { ok: false, error: { code: "SPEC_LAYOUT_FAILED", message } }
}

function featureMapFailure(message: string): ProjectInitializationResult {
  return { ok: false, error: { code: "FEATURE_MAP_FAILED", message } }
}

function isErrno(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === code
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
