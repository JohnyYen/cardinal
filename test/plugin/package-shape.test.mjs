import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

const packageJson = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"))
const skillPath = new URL("../../skills/engineering-workflow/SKILL.md", import.meta.url)
const skill = readFileSync(skillPath, "utf8")

test("package entrypoint and bundled assets are included in the distributable", () => {
  assert.equal(packageJson.main, "./index.ts")
  assert.equal(packageJson.exports, "./index.ts")
  assert.ok(packageJson.files.includes("index.ts"))
  assert.ok(packageJson.files.includes("src"))
  assert.ok(packageJson.files.includes("skills"))
  assert.ok(packageJson.files.includes("README.md"))
  assert.ok(packageJson.files.includes("CARDINAL-PRD-v1.1.md"))
  assert.equal(packageJson.license, "Apache-2.0")
  assert.equal(packageJson.repository.url, "git+https://github.com/JohnyYen/cardinal.git")
  assert.equal(packageJson.homepage, "https://github.com/JohnyYen/cardinal#readme")
  assert.equal(packageJson.bugs.url, "https://github.com/JohnyYen/cardinal/issues")
  assert.equal(packageJson.publishConfig.access, "public")
  assert.ok(packageJson.keywords.includes("opencode"))
  assert.equal(packageJson.scripts.prepublishOnly, "npm test")
})

test("bundled Engineering Skill has complete discovery metadata matching its directory", () => {
  assert.match(skill, /^---\nname: engineering-workflow$/m)
  assert.match(skill, /^description: "Trigger:/m)
  assert.match(skill, /^license: Apache-2.0$/m)
  assert.match(skill, /^  author: "CARDINAL"$/m)
  assert.match(skill, /^  version: "0\.1\.0"$/m)
})
