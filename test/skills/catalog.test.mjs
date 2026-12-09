import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { engineeringSkillCatalog } from "../../src/core/skills/catalog.ts"

const projectRoot = fileURLToPath(new URL("../../", import.meta.url))
const skillsRoot = path.join(projectRoot, "skills")

test("catalog entries match every packaged Skill directory", () => {
  const directories = readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  const catalogIds = engineeringSkillCatalog.map((entry) => entry.id).sort()

  assert.deepEqual(catalogIds, directories)
})

test("principle registry includes all 24 principles from the PRD", () => {
  const principlesPath = path.join(skillsRoot, "principle-registry", "references", "principles.md")
  const content = readFileSync(principlesPath, "utf8")
  const names = [
    "attack-the-premise",
    "foundational-thinking",
    "model-the-domain",
    "experience-first",
    "exhaust-the-design-space",
    "redesign-from-first-principles",
    "boundary-discipline",
    "type-system-discipline",
    "laziness-protocol",
    "minimize-reader-load",
    "fix-root-causes",
    "subtract-before-you-add",
    "migrate-callers-then-delete-legacy-apis",
    "build-the-lever",
    "guard-the-context-window",
    "make-operations-idempotent",
    "separate-before-serializing-shared-state",
    "sequence-verifiable-units",
    "outcome-oriented-execution",
    "never-block-on-the-human",
    "prove-it-works",
    "test-behavior-not-implementation",
    "explain-the-number",
    "encode-lessons-in-structure",
  ]

  for (const name of names) assert.match(content, new RegExp(`principle-${name}`))
})
