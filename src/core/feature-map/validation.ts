import {
  FEATURE_CERTAINTIES,
  FEATURE_LIST_FIELDS,
  type FeatureMap,
  type FeatureMapIssue,
  type FeatureMapValidationReport,
} from "./contracts.ts"

export function validateFeatureMap(map: FeatureMap): FeatureMapValidationReport {
  const issues: FeatureMapIssue[] = []

  if (!map || map.version !== 1) {
    issues.push({ code: "INVALID_VERSION", message: "Feature Map version must be 1." })
  }
  if (typeof map?.project !== "string" || !map.project.trim()) {
    issues.push({ code: "MISSING_FIELD", message: "A project name is required.", field: "project" })
  }
  if (!Array.isArray(map?.features)) {
    issues.push({ code: "INVALID_FEATURES", message: "Features must be a list.", field: "features" })
    return Object.freeze({ valid: false, issues: Object.freeze(issues) })
  }

  const ids = new Set<string>()
  for (const feature of map.features) {
    const id = typeof feature?.id === "string" ? feature.id : "<unknown>"
    if (typeof feature?.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(feature.id)) {
      issues.push({ code: "INVALID_FEATURE_ID", message: `Feature '${id}' has an invalid ID.`, featureId: id, field: "id" })
    }
    if (ids.has(id)) {
      issues.push({ code: "DUPLICATE_FEATURE", message: `Feature '${id}' is duplicated.`, featureId: id, field: "id" })
    }
    ids.add(id)

    if (typeof feature?.name !== "string" || !feature.name.trim()) {
      issues.push({ code: "MISSING_FIELD", message: `Feature '${id}' requires a name.`, featureId: id, field: "name" })
    }
    if (typeof feature?.summary !== "string" || !feature.summary.trim()) {
      issues.push({ code: "MISSING_FIELD", message: `Feature '${id}' requires a summary.`, featureId: id, field: "summary" })
    }
    if (typeof feature?.certainty !== "string" || !(FEATURE_CERTAINTIES as readonly string[]).includes(feature.certainty)) {
      issues.push({ code: "INVALID_CERTAINTY", message: `Feature '${id}' has an invalid certainty.`, featureId: id, field: "certainty" })
    }

    for (const field of FEATURE_LIST_FIELDS) {
      const values = feature?.[field]
      if (!Array.isArray(values) || values.some((value) => typeof value !== "string" || !value.trim())) {
        issues.push({ code: "INVALID_REFERENCE", message: `Feature '${id}' field '${field}' must be a non-empty string list.`, featureId: id, field })
        continue
      }
      const seen = new Set<string>()
      for (const value of values) {
        if (seen.has(value)) {
          issues.push({ code: "DUPLICATE_REFERENCE", message: `Feature '${id}' repeats '${value}' in '${field}'.`, featureId: id, field })
        }
        seen.add(value)
      }
    }

    const entrypoints = Array.isArray(feature?.entrypoints) ? feature.entrypoints : []
    const components = Array.isArray(feature?.components) ? feature.components : []
    if (feature?.certainty === "confirmed" && entrypoints.length === 0 && components.length === 0) {
      issues.push({
        code: "MISSING_REFERENCE",
        message: `Confirmed feature '${id}' needs at least one entrypoint or component.`,
        featureId: id,
      })
    }
  }

  return Object.freeze({ valid: issues.length === 0, issues: Object.freeze(issues) })
}
