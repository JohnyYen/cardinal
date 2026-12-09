import { failure, isNonEmptyString, isStringList, success, type Result } from "../result.ts"

export interface SkillDefinition {
  readonly id: string
  readonly profileId: string
  readonly intentTags: readonly string[]
  readonly dependencies: readonly string[]
}

export interface SkillResolutionRequest {
  readonly profileId: string
  readonly intentTags: readonly string[]
  readonly activeSkillIds?: readonly string[]
}

export class SkillRegistry {
  private readonly skills = new Map<string, SkillDefinition>()

  register(skill: SkillDefinition): Result<SkillDefinition> {
    if (
      !skill ||
      !isNonEmptyString(skill.id) ||
      !isNonEmptyString(skill.profileId) ||
      !isStringList(skill.intentTags) ||
      skill.intentTags.length === 0 ||
      !isStringList(skill.dependencies)
    ) {
      return failure("INVALID_ARGUMENT", "Skill requires an ID, profile, intent tags, and dependency list.")
    }

    if (this.skills.has(skill.id)) return failure("DUPLICATE_ID", `Skill '${skill.id}' is already registered.`)

    const stored = Object.freeze({
      ...skill,
      intentTags: Object.freeze([...skill.intentTags]),
      dependencies: Object.freeze([...skill.dependencies]),
    })
    this.skills.set(stored.id, stored)
    return success(stored)
  }

  get(skillId: string): SkillDefinition | undefined {
    return this.skills.get(skillId)
  }

  list(profileId: string): readonly SkillDefinition[] {
    return Object.freeze([...this.skills.values()].filter((skill) => skill.profileId === profileId || skill.profileId === "shared"))
  }

  resolve(request: SkillResolutionRequest): Result<readonly SkillDefinition[]> {
    if (
      !request ||
      !isNonEmptyString(request.profileId) ||
      !isStringList(request.intentTags) ||
      (request.activeSkillIds !== undefined && !isStringList(request.activeSkillIds))
    ) {
      return failure("INVALID_ARGUMENT", "Skill resolution requires a profile and valid intent tags.")
    }

    const active = new Set(request.activeSkillIds ?? [])
    const included = new Set<string>()
    const visiting = new Set<string>()
    const resolved: SkillDefinition[] = []
    const matches = [...this.skills.values()].filter(
      (skill) =>
        (skill.profileId === request.profileId || skill.profileId === "shared") &&
        skill.intentTags.some((tag) => request.intentTags.includes(tag)),
    )

    const visit = (skillId: string): Result<void> => {
      if (active.has(skillId) || included.has(skillId)) return success(undefined)
      if (visiting.has(skillId)) return failure("DEPENDENCY_CYCLE", `Skill dependency cycle includes '${skillId}'.`)

      const skill = this.skills.get(skillId)
      if (!skill) return failure("DEPENDENCY_NOT_FOUND", `Skill dependency '${skillId}' is not registered.`)
      if (skill.profileId !== request.profileId && skill.profileId !== "shared") {
        return failure("DEPENDENCY_NOT_FOUND", `Skill '${skillId}' is not available to profile '${request.profileId}'.`)
      }

      visiting.add(skillId)
      for (const dependency of skill.dependencies) {
        const result = visit(dependency)
        if (!result.ok) return result
      }
      visiting.delete(skillId)
      included.add(skillId)
      resolved.push(skill)
      return success(undefined)
    }

    for (const skill of matches) {
      const result = visit(skill.id)
      if (!result.ok) return result
    }

    return success(Object.freeze(resolved))
  }
}
