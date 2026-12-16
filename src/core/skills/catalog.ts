import { failure, success, type Result } from "../result.ts"
import { SkillRegistry, type SkillDefinition } from "./registry.ts"

const definitions: readonly SkillDefinition[] = [
  { id: "engineering-workflow", profileId: "engineering", intentTags: ["software-engineering", "engineering"], dependencies: [] },
  { id: "goal", profileId: "engineering", intentTags: ["goal-execution", "end-to-end-delivery", "full-workflow"], dependencies: ["engineering-workflow", "figure-it-out", "show-me-your-work"] },
  { id: "loop", profileId: "engineering", intentTags: ["repetition", "iteration", "until-condition"], dependencies: ["show-me-your-work"] },
  { id: "in-your-own-words", profileId: "engineering", intentTags: ["ambiguous-request", "request-understanding"], dependencies: [] },
  { id: "sharpen", profileId: "engineering", intentTags: ["requirements", "acceptance-criteria"], dependencies: ["in-your-own-words"] },
  { id: "how", profileId: "engineering", intentTags: ["code-path", "behavior-flow"], dependencies: [] },
  { id: "why", profileId: "engineering", intentTags: ["root-cause", "reasoning"], dependencies: ["how"] },
  { id: "recall", profileId: "engineering", intentTags: ["previous-work", "memory-recall"], dependencies: [] },
  { id: "teach", profileId: "engineering", intentTags: ["concept-explanation", "learning"], dependencies: [] },
  { id: "blast-radius", profileId: "engineering", intentTags: ["change-impact", "shared-contract-risk"], dependencies: ["how"] },
  { id: "ketchup", profileId: "engineering", intentTags: ["project-ramp-up", "repository-summary"], dependencies: ["how"] },
  { id: "architect", profileId: "engineering", intentTags: ["architecture", "technical-design"], dependencies: ["how"] },
  { id: "arena", profileId: "engineering", intentTags: ["design-alternatives", "tradeoffs"], dependencies: ["architect"] },
  { id: "swarm", profileId: "engineering", intentTags: ["parallel-work", "independent-units"], dependencies: ["figure-it-out"] },
  { id: "interrogate", profileId: "engineering", intentTags: ["consequential-ambiguity", "product-questions"], dependencies: ["sharpen"] },
  { id: "tdd", profileId: "engineering", intentTags: ["test-first", "behavior-change"], dependencies: ["show-me-your-work"] },
  { id: "typescript-best-practices", profileId: "engineering", intentTags: ["typescript"], dependencies: [] },
  { id: "no-comments", profileId: "engineering", intentTags: ["comments", "code-comments"], dependencies: [] },
  { id: "unslop", profileId: "engineering", intentTags: ["text-cleanup", "prose"], dependencies: [] },
  { id: "technical-writing", profileId: "engineering", intentTags: ["technical-documentation"], dependencies: ["show-me-your-work"] },
  { id: "benchmark-checklist", profileId: "engineering", intentTags: ["performance-baseline", "benchmark"], dependencies: ["how"] },
  { id: "figure-it-out", profileId: "engineering", intentTags: ["complex-planning", "dependency-graph"], dependencies: ["sharpen"] },
  { id: "correct", profileId: "engineering", intentTags: ["user-correction", "regression"], dependencies: ["tdd", "encode-learning"] },
  { id: "learn", profileId: "engineering", intentTags: ["retrospective", "reusable-learning"], dependencies: ["show-me-your-work", "encode-learning"] },
  { id: "encode-learning", profileId: "engineering", intentTags: ["encode-learning", "durable-guard", "feedback-loop"], dependencies: ["principle-registry", "show-me-your-work"] },
  { id: "reframe", profileId: "engineering", intentTags: ["problem-reframing"], dependencies: ["in-your-own-words"] },
  { id: "show-me-your-work", profileId: "engineering", intentTags: ["evidence", "traceability"], dependencies: [] },
  { id: "ai-slop-detection", profileId: "engineering", intentTags: ["code-review", "maintainability"], dependencies: ["show-me-your-work"] },
  { id: "principle-registry", profileId: "engineering", intentTags: ["engineering-principles", "principle-selection"], dependencies: [] },
  { id: "feature-map", profileId: "engineering", intentTags: ["feature-map", "product-functionality", "code-location"], dependencies: ["how"] },
  { id: "code-intelligence", profileId: "engineering", intentTags: ["codegraph", "code-intelligence", "code-index", "impact-analysis"], dependencies: ["how", "blast-radius"] },
  { id: "application-control", profileId: "engineering", intentTags: ["app-control", "browser-automation", "cli-tui", "runtime-verification"], dependencies: ["show-me-your-work", "feature-map"] },
  { id: "create-verification-skill", profileId: "engineering", intentTags: ["verification-skill", "runtime-verification", "evidence"], dependencies: ["application-control", "feature-map"] },
  { id: "maintain-verification-skill", profileId: "engineering", intentTags: ["verification-maintenance", "feature-map-drift", "app-audit"], dependencies: ["create-verification-skill", "application-control", "feature-map"] },
  { id: "statechart", profileId: "engineering", intentTags: ["state-machine", "model-visualization", "formal-model"], dependencies: ["show-me-your-work"] },
  { id: "create-formal-verification-skill", profileId: "engineering", intentTags: ["formal-verification", "model-checking", "tla-plus", "lean"], dependencies: ["show-me-your-work", "blast-radius"] },
  { id: "maintain-formal-verification-skill", profileId: "engineering", intentTags: ["formal-verification-maintenance", "proof-drift", "stale-model"], dependencies: ["create-formal-verification-skill", "show-me-your-work"] },
  { id: "babysit-pr", profileId: "engineering", intentTags: ["pull-request", "ci-fix", "review-feedback"], dependencies: ["show-me-your-work"] },
  { id: "ship-pr-stack", profileId: "engineering", intentTags: ["pull-request-stack", "merge", "integration-verification"], dependencies: ["babysit-pr", "show-me-your-work"] },
  { id: "skill-eval", profileId: "engineering", intentTags: ["skill-evaluation", "skill-quality", "eval"], dependencies: ["benchmark-checklist", "show-me-your-work"] },
]

export const engineeringSkillCatalog: readonly SkillDefinition[] = Object.freeze(
  definitions.map((skill) =>
    Object.freeze({
      ...skill,
      intentTags: Object.freeze([...skill.intentTags]),
      dependencies: Object.freeze([...skill.dependencies]),
    }),
  ),
)

export function createEngineeringSkillRegistry(): Result<SkillRegistry> {
  const registry = new SkillRegistry()
  for (const skill of engineeringSkillCatalog) {
    const result = registry.register(skill)
    if (!result.ok) return failure(result.error.code, result.error.message)
  }
  return success(registry)
}
