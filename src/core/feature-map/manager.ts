import {
  FEATURE_CERTAINTIES,
  featureMapFailure,
  featureMapSuccess,
  type CreateFeatureMapInput,
  type FeatureEntry,
  type FeatureMap,
  type FeatureMapFilter,
  type FeatureMapResult,
  type FeatureMapStore,
  type FeatureMapValidationReport,
  type UpdateFeatureMapInput,
} from "./contracts.ts"
import { validateFeatureMap } from "./validation.ts"
import { parseFeatureMap, serializeFeatureMap } from "./yaml.ts"

export interface FeatureMapManager {
  create(input: CreateFeatureMapInput): Promise<FeatureMapResult<FeatureMap>>
  query(filter?: FeatureMapFilter): Promise<FeatureMapResult<readonly FeatureEntry[]>>
  update(input: UpdateFeatureMapInput): Promise<FeatureMapResult<FeatureMap>>
  validate(): Promise<FeatureMapResult<FeatureMapValidationReport>>
}

export class FeatureMapService implements FeatureMapManager {
  private readonly store: FeatureMapStore

  constructor(store: FeatureMapStore) {
    this.store = store
  }

  async create(input: CreateFeatureMapInput): Promise<FeatureMapResult<FeatureMap>> {
    if (!input || typeof input.project !== "string" || !input.project.trim()) {
      return featureMapFailure("INVALID_FEATURE_MAP", "A project name is required.")
    }
    if (input.features !== undefined && !Array.isArray(input.features)) {
      return featureMapFailure("INVALID_FEATURE_MAP", "Features must be a list.")
    }

    const existing = await this.store.read()
    if (!existing.ok) return existing
    if (existing.value !== undefined) {
      return featureMapFailure("FEATURE_MAP_ALREADY_EXISTS", "feature-map.yaml already exists.")
    }

    const map = freezeMap({ version: 1, project: input.project, features: input.features ?? [] })
    const report = validateFeatureMap(map)
    if (!report.valid) return featureMapFailure("INVALID_FEATURE_MAP", "The Feature Map is invalid.", report)

    const written = await this.store.write(serializeFeatureMap(map))
    if (!written.ok) return written
    return featureMapSuccess(map)
  }

  async query(filter: FeatureMapFilter = {}): Promise<FeatureMapResult<readonly FeatureEntry[]>> {
    if (filter.certainty !== undefined && !(FEATURE_CERTAINTIES as readonly string[]).includes(filter.certainty)) {
      return featureMapFailure("INVALID_FEATURE_MAP", `Unknown certainty '${String(filter.certainty)}'.`)
    }
    if (filter.text !== undefined && typeof filter.text !== "string") {
      return featureMapFailure("INVALID_FEATURE_MAP", "The text filter must be a string.")
    }

    const map = await this.load()
    if (!map.ok) return map
    const text = filter.text?.trim().toLowerCase() ?? ""
    const features = map.value.features.filter(
      (feature) =>
        (!filter.certainty || feature.certainty === filter.certainty) &&
        (!text || JSON.stringify(feature).toLowerCase().includes(text)),
    )
    return featureMapSuccess(Object.freeze(features))
  }

  async update(input: UpdateFeatureMapInput): Promise<FeatureMapResult<FeatureMap>> {
    if (!input?.feature) return featureMapFailure("INVALID_FEATURE_MAP", "A feature is required.")

    const map = await this.load()
    if (!map.ok) return map
    const features = [...map.value.features]
    const index = features.findIndex((feature) => feature.id === input.feature.id)
    if (index >= 0 && !input.replace) {
      return featureMapFailure("DUPLICATE_FEATURE", `Feature '${input.feature.id}' already exists.`)
    }
    if (index >= 0) features[index] = input.feature
    else features.push(input.feature)

    const updated = freezeMap({ version: 1, project: map.value.project, features })
    const report = validateFeatureMap(updated)
    if (!report.valid) return featureMapFailure("INVALID_FEATURE_MAP", "The Feature Map is invalid.", report)

    const written = await this.store.write(serializeFeatureMap(updated))
    if (!written.ok) return written
    return featureMapSuccess(updated)
  }

  async validate(): Promise<FeatureMapResult<FeatureMapValidationReport>> {
    const read = await this.store.read()
    if (!read.ok) return read
    if (read.value === undefined) {
      return featureMapFailure("FEATURE_MAP_NOT_FOUND", "feature-map.yaml does not exist.")
    }
    const parsed = parseFeatureMap(read.value)
    if (!parsed.ok) return parsed
    return featureMapSuccess(validateFeatureMap(parsed.value))
  }

  private async load(): Promise<FeatureMapResult<FeatureMap>> {
    const read = await this.store.read()
    if (!read.ok) return read
    if (read.value === undefined) {
      return featureMapFailure("FEATURE_MAP_NOT_FOUND", "feature-map.yaml does not exist.")
    }
    return parseFeatureMap(read.value)
  }
}

function freezeMap(map: FeatureMap): FeatureMap {
  return Object.freeze({
    version: 1 as const,
    project: map.project,
    features: Object.freeze((map.features ?? []).map(freezeFeature)),
  })
}

function freezeFeature(feature: FeatureEntry): FeatureEntry {
  return Object.freeze({
    ...feature,
    entrypoints: freezeList(feature.entrypoints),
    components: freezeList(feature.components),
    rules: freezeList(feature.rules),
    flows: freezeList(feature.flows),
    verifications: freezeList(feature.verifications),
  })
}

function freezeList(value: readonly string[]): readonly string[] {
  return Array.isArray(value) ? Object.freeze([...value]) : value
}
