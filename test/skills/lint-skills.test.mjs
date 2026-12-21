import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const projectRoot = fileURLToPath(new URL("../../", import.meta.url))
const lintScript = path.join(projectRoot, "scripts", "lint-skills.mjs")

function runLint(...args) {
  return spawnSync(process.execPath, [lintScript, ...args], { cwd: projectRoot, encoding: "utf8" })
}

test("Skill lint passes on every packaged Skill", () => {
  const result = runLint()
  assert.equal(result.status, 0, `lint exited with ${result.status}:\n${result.stderr}`)
  assert.equal(result.stderr, "")
  assert.match(result.stdout, /Skill lint passed/)
})

test("Skill lint reports violations as file:line messages", (t) => {
  const fixtureRoot = mkdtempSync(path.join(os.tmpdir(), "cardinal-lint-"))
  t.after(() => rmSync(fixtureRoot, { recursive: true, force: true }))

  const brokenSkill = path.join(fixtureRoot, "skills", "broken-skill")
  const duplicateSkill = path.join(fixtureRoot, "skills", "duplicate-skill")
  mkdirSync(path.join(brokenSkill, "references"), { recursive: true })
  mkdirSync(duplicateSkill, { recursive: true })

  const sections = [
    "## Activation Contract",
    "## Hard Rules",
    "## Decision Gates",
    "## Execution Steps",
    "## Output Contract",
    "## References",
  ]
  const description = 'description: "Trigger: fixture skill"'

  writeFileSync(
    path.join(brokenSkill, "SKILL.md"),
    [
      "---",
      "name: wrong-name",
      description,
      "license: MIT",
      "metadata:",
      '  author: "Nobody"',
      '  version: "9.9.9"',
      "---",
      "",
      "# Broken",
      "",
      ...sections.flatMap((section) => [section, ""]),
      "See `../missing/SKILL.md` and [the guide](../nowhere/guide.md).",
    ].join("\n"),
  )
  writeFileSync(
    path.join(duplicateSkill, "SKILL.md"),
    ["---", "name: duplicate-skill", description, "license: Apache-2.0", "metadata:", '  author: "CARDINAL"', '  version: "0.1.0"', "---", "", "# Duplicate", "", ...sections, ""].join("\n"),
  )

  const result = runLint(fixtureRoot)

  assert.equal(result.status, 1)
  assert.equal(result.stdout, "")
  for (const expected of [
    /skills\/broken-skill\/SKILL\.md:2: name "wrong-name" does not match directory "broken-skill"/,
    /skills\/broken-skill\/SKILL\.md:\d+: frontmatter must declare "license: Apache-2\.0"/,
    /skills\/broken-skill\/SKILL\.md:\d+: metadata must declare author "CARDINAL"/,
    /skills\/broken-skill\/SKILL\.md:\d+: metadata must declare version "0\.1\.0"/,
    /skills\/broken-skill\/SKILL\.md:\d+: unresolved reference "\.\.\/missing\/SKILL\.md"/,
    /skills\/broken-skill\/SKILL\.md:\d+: unresolved reference "\.\.\/nowhere\/guide\.md"/,
    /skills\/broken-skill\/SKILL\.md:\d+: file must end with a newline/,
    /skills\/duplicate-skill\/SKILL\.md:\d+: duplicate description, also used by skills\/broken-skill/,
  ]) {
    assert.match(result.stderr, expected)
  }
})

test("Skill lint validates eval case files", (t) => {
  const fixtureRoot = mkdtempSync(path.join(os.tmpdir(), "cardinal-lint-evals-"))
  t.after(() => rmSync(fixtureRoot, { recursive: true, force: true }))

  mkdirSync(path.join(fixtureRoot, "skills", "unslop"), { recursive: true })
  writeFileSync(
    path.join(fixtureRoot, "skills", "unslop", "SKILL.md"),
    readFileSync(path.join(projectRoot, "skills", "unslop", "SKILL.md"), "utf8"),
  )
  mkdirSync(path.join(fixtureRoot, "evals", "unslop"), { recursive: true })
  writeFileSync(
    path.join(fixtureRoot, "evals", "unslop", "cases.yaml"),
    [
      "- id: E-01",
      "  kind: output",
      '  request: "Tighten this."',
      "  source: |",
      "    one two three four",
      "  criteria:",
      "    - id: only",
      "      kind: objective",
      "      question: Shorter.",
      "      grader: code",
      "      check:",
      "        type: max-word-ratio",
      "        ratio: 0.5",
      "  holdout: false",
      "  runs: 1",
      "",
    ].join("\n"),
  )

  const result = runLint(fixtureRoot)

  assert.equal(result.status, 1)
  assert.equal(result.stdout, "")
  assert.match(result.stderr, /evals\/unslop\/cases\.yaml:1: .*runs >= 3/)
  assert.match(result.stderr, /evals\/unslop\/cases\.yaml:1: .*at least one invariant/)
})
