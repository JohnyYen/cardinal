#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { parseEvalCases, validateCases } from "./lib/eval-cases.mjs"

// Usage: node scripts/lint-skills.mjs [root]
// root defaults to the repository that contains this script.
const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."))
const skillsRoot = path.join(root, "skills")

const requiredSections = [
  "## Activation Contract",
  "## Hard Rules",
  "## Decision Gates",
  "## Execution Steps",
  "## Output Contract",
  "## References",
]
const referenceExtensions = [".md", ".ts", ".mjs", ".yaml"]

const errors = []

function report(file, line, message) {
  errors.push(`${path.relative(root, file)}:${line}: ${message}`)
}

function lineOf(content, pattern) {
  const index = content.split("\n").findIndex((line) => (pattern instanceof RegExp ? pattern.test(line) : line.includes(pattern)))
  return index === -1 ? 1 : index + 1
}

function* walkFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name)
    if (entry.isDirectory()) yield* walkFiles(entryPath)
    else if (entry.isFile()) yield entryPath
  }
}

function checkReferences(citingFile) {
  const lines = readFileSync(citingFile, "utf8").split("\n")
  const citingDirectory = path.dirname(citingFile)

  lines.forEach((line, index) => {
    const targets = [...line.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)].map((match) => match[1])
    for (const match of line.matchAll(/`([^`\n]+)`/g)) {
      const span = match[1]
      const isRelativePath = span.startsWith("./") || span.startsWith("../")
      if (isRelativePath && referenceExtensions.some((extension) => span.endsWith(extension))) targets.push(span)
    }

    for (const target of targets) {
      if (/[<>*]/.test(target)) continue // placeholder, not a real path
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#") || target.startsWith("/")) continue
      const targetPath = target.split("#")[0]
      if (!targetPath) continue
      if (!existsSync(path.resolve(citingDirectory, targetPath))) {
        report(citingFile, index + 1, `unresolved reference "${target}"`)
      }
    }
  })
}

const skillNames = readdirSync(skillsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()

const descriptionOwners = new Map()

for (const skillName of skillNames) {
  const skillPath = path.join(skillsRoot, skillName, "SKILL.md")
  if (!existsSync(skillPath)) {
    report(skillPath, 1, `missing SKILL.md for skill directory "${skillName}"`)
    continue
  }
  const content = readFileSync(skillPath, "utf8")

  const frontmatter = content.match(/^---\n([\s\S]*?)\n---\n/)
  if (!frontmatter) {
    report(skillPath, 1, "missing YAML frontmatter")
  } else {
    const block = frontmatter[1]
    const metadataLine = lineOf(content, /^metadata:$/)

    const name = block.match(/^name: (.+)$/m)
    if (!name) report(skillPath, 1, 'frontmatter is missing "name"')
    else if (name[1] !== skillName) {
      report(skillPath, lineOf(content, /^name:/), `name "${name[1]}" does not match directory "${skillName}"`)
    }

    const descriptionLine = content.split("\n").find((line) => line.startsWith("description: "))
    if (!descriptionLine) {
      report(skillPath, 1, 'frontmatter is missing "description"')
    } else {
      const descriptionLineNumber = lineOf(content, descriptionLine)
      if (!/^description: "Trigger: .+"$/.test(descriptionLine)) {
        report(skillPath, descriptionLineNumber, 'description must be a quoted string starting with "Trigger: "')
      }
      if (descriptionLine.length > 250) {
        report(skillPath, descriptionLineNumber, `description is ${descriptionLine.length} chars, over the 250-char loader limit`)
      }
      if (descriptionOwners.has(descriptionLine)) {
        report(skillPath, descriptionLineNumber, `duplicate description, also used by skills/${descriptionOwners.get(descriptionLine)}`)
      } else {
        descriptionOwners.set(descriptionLine, skillName)
      }
    }

    if (!/^license: Apache-2\.0$/m.test(block)) report(skillPath, metadataLine, 'frontmatter must declare "license: Apache-2.0"')
    if (!/^  author: "CARDINAL"$/m.test(block)) report(skillPath, metadataLine, 'metadata must declare author "CARDINAL"')
    if (!/^  version: "0\.1\.0"$/m.test(block)) report(skillPath, metadataLine, 'metadata must declare version "0.1.0"')
  }

  let previousIndex = -1
  for (const section of requiredSections) {
    const currentIndex = content.indexOf(section)
    if (currentIndex === -1) {
      report(skillPath, 1, `missing required section "${section}"`)
      continue
    }
    const currentLine = content.slice(0, currentIndex).split("\n").length
    if (currentIndex < previousIndex) report(skillPath, currentLine, `section "${section}" is out of order`)
    previousIndex = Math.max(previousIndex, currentIndex)
  }

  const referencesDirectory = path.join(skillsRoot, skillName, "references")
  const citingFiles = [skillPath, ...(existsSync(referencesDirectory) ? walkFiles(referencesDirectory) : [])]
  for (const citingFile of citingFiles) checkReferences(citingFile)
}

for (const file of walkFiles(skillsRoot)) {
  const content = readFileSync(file, "utf8")
  if (!content.endsWith("\n")) report(file, content.split("\n").length, "file must end with a newline")
}

// Eval case files are part of a Skill's contract: validate their schema and
// the method rules that can be checked mechanically (runs, holdout, checks).
const evalsRoot = path.join(root, "evals")
if (existsSync(evalsRoot)) {
  const evalTargets = readdirSync(evalsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  for (const evalTarget of evalTargets) {
    const casesPath = path.join(evalsRoot, evalTarget, "cases.yaml")
    if (!existsSync(casesPath)) {
      report(casesPath, 1, `missing cases.yaml for eval directory "${evalTarget}"`)
      continue
    }
    if (!existsSync(path.join(skillsRoot, evalTarget, "SKILL.md"))) {
      report(casesPath, 1, `eval target "skills/${evalTarget}" does not exist`)
    }

    const content = readFileSync(casesPath, "utf8")
    const parsed = parseEvalCases(content)
    for (const error of parsed.errors) report(casesPath, 1, error)
    if (parsed.errors.length > 0) continue

    const validation = validateCases(parsed.cases, { skillName: evalTarget })
    for (const error of validation.errors) report(casesPath, 1, error)
    for (const warning of validation.warnings) console.error(`${path.relative(root, casesPath)}:1: warning: ${warning}`)
    if (!content.endsWith("\n")) report(casesPath, content.split("\n").length, "file must end with a newline")
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(error)
  console.error(`Skill lint failed with ${errors.length} error(s).`)
  process.exitCode = 1
} else {
  console.log(`Skill lint passed: ${skillNames.length} skills checked.`)
}
