import { failure, isNonEmptyString, isStringList, success, type Result } from "../result.ts"

export interface ProfileDefinition {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly capabilities: readonly string[]
  readonly principles: readonly string[]
}

export const engineeringProfile: ProfileDefinition = Object.freeze({
  id: "engineering",
  name: "Engineering",
  description: "Transforms software problems into justified, incremental, verifiable solutions.",
  capabilities: Object.freeze([
    "problem-discovery",
    "technical-design",
    "delivery-planning",
    "implementation",
    "verification",
  ]),
  principles: Object.freeze([
    "purpose-driven",
    "evidence-based-execution",
    "controlled-autonomy",
    "human-direction",
  ]),
})

export class ProfileRegistry {
  private readonly profiles = new Map<string, ProfileDefinition>()
  private activeProfileId: string | undefined

  register(profile: ProfileDefinition): Result<ProfileDefinition> {
    if (
      !profile ||
      !isNonEmptyString(profile.id) ||
      !isNonEmptyString(profile.name) ||
      !isNonEmptyString(profile.description) ||
      !isStringList(profile.capabilities) ||
      !isStringList(profile.principles)
    ) {
      return failure("INVALID_ARGUMENT", "Profile requires an ID, name, description, capabilities, and principles.")
    }

    if (this.profiles.has(profile.id)) {
      return failure("DUPLICATE_ID", `Profile '${profile.id}' is already registered.`)
    }

    const stored = Object.freeze({
      ...profile,
      capabilities: Object.freeze([...profile.capabilities]),
      principles: Object.freeze([...profile.principles]),
    })
    this.profiles.set(stored.id, stored)
    return success(stored)
  }

  get(profileId: string): ProfileDefinition | undefined {
    return this.profiles.get(profileId)
  }

  list(): readonly ProfileDefinition[] {
    return Object.freeze([...this.profiles.values()])
  }

  activate(profileId: string): Result<ProfileDefinition> {
    const profile = this.profiles.get(profileId)
    if (!profile) return failure("NOT_FOUND", `Profile '${profileId}' is not registered.`)

    this.activeProfileId = profileId
    return success(profile)
  }

  activeProfile(): ProfileDefinition | undefined {
    return this.activeProfileId ? this.profiles.get(this.activeProfileId) : undefined
  }
}
