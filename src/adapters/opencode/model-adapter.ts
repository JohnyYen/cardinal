import { ModelRegistry, type ModelDefinition } from "../../core/model/registry.ts"
import {
  MODEL_TASK_NEEDS,
  ModelSelector,
  selectedModel,
  type ModelSelectionGap,
  type ModelSelectionReport,
} from "../../core/model/selection.ts"
import { isNonEmptyString, isStringList } from "../../core/result.ts"

/** One model declared for a task need. `providerId` and `id` form the runtime reference. */
export interface CardinalModelOptions {
  readonly id: string
  readonly providerId: string
  readonly capabilities?: readonly string[]
}

/**
 * Models declared per task need. Interpretation covers understanding and
 * refining requests; execution covers doing the work (PRD §4.6, FR-023).
 */
export interface CardinalModelsOptions {
  readonly interpretation?: CardinalModelOptions
  readonly execution?: CardinalModelOptions
}

/**
 * Registry resolution translated into OpenCode's `provider/model` references.
 * `execution` configures the cardinal agent and `interpretation` configures
 * the /cardinal command: OpenCode runs one model per agent run, so the two
 * needs map to CARDINAL's two runtime surfaces.
 */
export interface OpenCodeModelPlan {
  readonly report: ModelSelectionReport
  readonly agentModel?: string
  readonly commandModel?: string
  readonly summary: string
}

interface ConfiguredModel {
  readonly need: string
  readonly id: string
  readonly providerId: string
  readonly capabilities: readonly string[]
}

export function planOpenCodeModels(models?: CardinalModelsOptions): OpenCodeModelPlan {
  const registry = new ModelRegistry()
  const gaps: ModelSelectionGap[] = []
  const configured: ConfiguredModel[] = []

  for (const need of MODEL_TASK_NEEDS) {
    const entry = models?.[need]
    if (entry === undefined) continue
    if (!isModelOptions(entry)) {
      gaps.push({
        need,
        code: "INVALID_ARGUMENT",
        message: `Model configuration for '${need}' requires an ID, a provider, and valid capabilities.`,
      })
      continue
    }
    configured.push({
      need,
      id: entry.id,
      providerId: entry.providerId,
      capabilities: entry.capabilities ?? [],
    })
  }

  const byId = new Map<string, ConfiguredModel[]>()
  for (const model of configured) {
    const group = byId.get(model.id)
    if (group) group.push(model)
    else byId.set(model.id, [model])
  }

  const rejected = new Set<string>()
  for (const [id, group] of byId) {
    if (new Set(group.map((model) => model.providerId)).size > 1) {
      rejected.add(id)
      for (const model of group) {
        gaps.push({
          need: model.need,
          code: "INVALID_ARGUMENT",
          message: `Model '${id}' is declared with conflicting providers.`,
        })
      }
      continue
    }

    const registered = registry.register({
      id,
      providerId: group[0].providerId,
      taskTypes: group.map((model) => model.need),
      capabilities: [...new Set(group.flatMap((model) => model.capabilities))],
    })
    if (!registered.ok) {
      rejected.add(id)
      for (const model of group) {
        gaps.push({ need: model.need, code: registered.error.code, message: registered.error.message })
      }
    }
  }

  const selector = new ModelSelector(registry)
  const resolved = selector.selectAll(
    configured.filter((model) => !rejected.has(model.id)).map((model) => ({ need: model.need })),
  )
  const report: ModelSelectionReport = Object.freeze({
    resolved: resolved.resolved,
    unresolved: Object.freeze([...gaps, ...resolved.unresolved].sort(byNeedOrder)),
  })

  const interpretation = selectedModel(report, "interpretation")
  const execution = selectedModel(report, "execution")

  return Object.freeze({
    report,
    ...(execution ? { agentModel: toOpenCodeModelReference(execution) } : {}),
    ...(interpretation ? { commandModel: toOpenCodeModelReference(interpretation) } : {}),
    summary: summarize(report, configured.length + gaps.length > 0),
  })
}

/** OpenCode selects models as `provider/model`; the provider ends at the first slash. */
export function toOpenCodeModelReference(model: ModelDefinition): string {
  return `${model.providerId}/${model.id}`
}

function summarize(report: ModelSelectionReport, configured: boolean): string {
  if (!configured) {
    return "No models are configured for CARDINAL; OpenCode's existing model selection is preserved."
  }

  const parts = MODEL_TASK_NEEDS.map((need) => {
    const model = selectedModel(report, need)
    if (model) return `${need}=${toOpenCodeModelReference(model)}`
    const gap = report.unresolved.find((entry) => entry.need === need)
    if (gap) return `${need}=unresolved (${gap.code}: ${gap.message})`
    return `${need}=not configured`
  })

  return `CARDINAL model needs: ${parts.join("; ")}.`
}

function byNeedOrder(a: ModelSelectionGap, b: ModelSelectionGap): number {
  return (MODEL_TASK_NEEDS as readonly string[]).indexOf(a.need) - (MODEL_TASK_NEEDS as readonly string[]).indexOf(b.need)
}

function isModelOptions(value: unknown): value is CardinalModelOptions {
  if (typeof value !== "object" || value === null) return false
  const candidate = value as Partial<CardinalModelOptions>
  return (
    isNonEmptyString(candidate.id) &&
    isNonEmptyString(candidate.providerId) &&
    (candidate.capabilities === undefined || isStringList(candidate.capabilities))
  )
}
