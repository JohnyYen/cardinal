import {
  FEATURE_CERTAINTIES,
  FEATURE_LIST_FIELDS,
  featureMapFailure,
  featureMapSuccess,
  type FeatureEntry,
  type FeatureMap,
  type FeatureMapResult,
} from "./contracts.ts"

const ROOT_KEYS = new Set(["version", "project", "features"])
const FEATURE_KEYS = new Set([
  "id",
  "name",
  "summary",
  "certainty",
  ...FEATURE_LIST_FIELDS,
])

export function parseFeatureMap(content: string): FeatureMapResult<FeatureMap> {
  if (typeof content !== "string") {
    return featureMapFailure("INVALID_FEATURE_MAP", "Feature Map content must be a string.")
  }

  const root: Record<string, unknown> = {}
  const features: Record<string, unknown>[] = []
  let current: Record<string, unknown> | undefined
  let inFeatures = false
  const lines = content.split(/\r?\n/)

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (!line.trim() || line.trim().startsWith("#")) continue

    const indent = line.match(/^\s*/)?.[0].length ?? 0
    const trimmed = line.trim()

    if (indent === 0) {
      const entry = splitEntry(trimmed)
      if (!entry || !ROOT_KEYS.has(entry.key)) {
        return invalid(`Unsupported top-level entry at line ${index + 1}.`)
      }
      if (entry.key === "features") {
        if (entry.value) {
          const value = parseScalar(entry.value)
          if (!Array.isArray(value)) return invalid(`'features' must be a list at line ${index + 1}.`)
          for (const item of value) {
            if (!isRecord(item)) return invalid(`Each feature must be a mapping at line ${index + 1}.`)
            features.push({ ...item })
          }
          inFeatures = false
        } else {
          inFeatures = true
        }
        root.features = features
        continue
      }
      root[entry.key] = parseScalar(entry.value)
      continue
    }

    if (!inFeatures) return invalid(`Unexpected indented entry at line ${index + 1}.`)

    if (trimmed.startsWith("- ")) {
      current = {}
      features.push(current)
      const entry = splitEntry(trimmed.slice(2))
      if (!entry) return invalid(`Invalid feature entry at line ${index + 1}.`)
      if (!assignFeatureField(current, entry.key, entry.value)) {
        return invalid(`Unsupported feature field '${entry.key}' at line ${index + 1}.`)
      }
      continue
    }

    if (!current) return invalid(`Feature field without a feature at line ${index + 1}.`)
    const entry = splitEntry(trimmed)
    if (!entry) return invalid(`Invalid feature field at line ${index + 1}.`)
    if (!assignFeatureField(current, entry.key, entry.value)) {
      return invalid(`Unsupported feature field '${entry.key}' at line ${index + 1}.`)
    }
  }

  if (root.version !== 1) return invalid("Feature Map version must be 1.")
  if (typeof root.project !== "string" || !root.project.trim()) return invalid("Feature Map requires a project name.")
  if (!Array.isArray(root.features)) return invalid("Feature Map requires a features list.")

  const normalized: FeatureEntry[] = []
  for (const raw of root.features) {
    if (!isRecord(raw)) return invalid("Each feature must be a mapping.")
    const id = raw.id
    const name = raw.name
    const summary = raw.summary
    const certainty = raw.certainty
    if (typeof id !== "string" || !id.trim()) return invalid("Each feature requires an ID.")
    if (typeof name !== "string" || !name.trim()) return invalid(`Feature '${id}' requires a name.`)
    if (typeof summary !== "string" || !summary.trim()) return invalid(`Feature '${id}' requires a summary.`)
    if (typeof certainty !== "string" || !(FEATURE_CERTAINTIES as readonly string[]).includes(certainty)) {
      return invalid(`Feature '${id}' has an invalid certainty.`)
    }

    const lists: Partial<Record<(typeof FEATURE_LIST_FIELDS)[number], readonly string[]>> = {}
    for (const field of FEATURE_LIST_FIELDS) {
      const value = raw[field] ?? []
      if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
        return invalid(`Feature '${id}' field '${field}' must be a string list.`)
      }
      lists[field] = Object.freeze([...value])
    }

    normalized.push(
      Object.freeze({
        id,
        name,
        summary,
        certainty: certainty as FeatureEntry["certainty"],
        entrypoints: lists.entrypoints ?? Object.freeze([]),
        components: lists.components ?? Object.freeze([]),
        rules: lists.rules ?? Object.freeze([]),
        flows: lists.flows ?? Object.freeze([]),
        verifications: lists.verifications ?? Object.freeze([]),
      }),
    )
  }

  return featureMapSuccess(
    Object.freeze({
      version: 1,
      project: root.project,
      features: Object.freeze(normalized),
    }),
  )
}

export function serializeFeatureMap(map: FeatureMap): string {
  const lines = ["version: 1", `project: ${JSON.stringify(map.project)}`, "features:"]
  for (const feature of map.features ?? []) {
    lines.push(`  - id: ${JSON.stringify(feature.id)}`)
    lines.push(`    name: ${JSON.stringify(feature.name)}`)
    lines.push(`    summary: ${JSON.stringify(feature.summary)}`)
    lines.push(`    certainty: ${JSON.stringify(feature.certainty)}`)
    for (const field of FEATURE_LIST_FIELDS) {
      lines.push(`    ${field}: ${JSON.stringify(feature[field] ?? [])}`)
    }
  }
  return `${lines.join("\n")}\n`
}

function splitEntry(value: string): { key: string; value: string } | undefined {
  const separator = value.indexOf(":")
  if (separator <= 0) return undefined
  return { key: value.slice(0, separator).trim(), value: value.slice(separator + 1).trim() }
}

function parseScalar(value: string): unknown {
  if (!value) return ""
  if (/^["[{\d-]/.test(value) || /^(true|false|null)$/.test(value)) {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  return value
}

function assignFeatureField(target: Record<string, unknown>, key: string, value: string): boolean {
  if (!FEATURE_KEYS.has(key)) return false
  target[key] = parseScalar(value)
  return true
}

function invalid<T = never>(message: string): FeatureMapResult<T> {
  return featureMapFailure("INVALID_FEATURE_MAP", message)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
