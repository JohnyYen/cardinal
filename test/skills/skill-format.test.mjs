import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const projectRoot = fileURLToPath(new URL("../../", import.meta.url))
const skillsRoot = path.join(projectRoot, "skills")
const requiredSections = [
  "## Activation Contract",
  "## Hard Rules",
  "## Decision Gates",
  "## Execution Steps",
  "## Output Contract",
  "## References",
]

test("each packaged Skill has valid loader metadata and required sections", () => {
  for (const directory of readdirSync(skillsRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
    const skillPath = path.join(skillsRoot, directory.name, "SKILL.md")
    const content = readFileSync(skillPath, "utf8")
    const frontmatter = content.match(/^---\n([\s\S]*?)\n---\n/)

    assert.ok(frontmatter, `${directory.name} must start with YAML frontmatter`)
    assert.match(frontmatter[1], new RegExp(`^name: ${directory.name}$`, "m"))
    const description = frontmatter[1].split("\n").find((line) => line.startsWith("description: "))
    assert.match(description, /^description: "Trigger: .+"$/)
    assert.ok(description.length <= 250, `${directory.name} description exceeds the Skill loader limit`)
    assert.match(frontmatter[1], /^license: Apache-2\.0$/m)
    assert.match(frontmatter[1], /^  author: "CARDINAL"$/m)
    assert.match(frontmatter[1], /^  version: "0\.1\.0"$/m)

    let previousIndex = -1
    for (const section of requiredSections) {
      const currentIndex = content.indexOf(section)
      assert.ok(currentIndex > previousIndex, `${directory.name} is missing or reorders ${section}`)
      previousIndex = currentIndex
    }
  }
})
