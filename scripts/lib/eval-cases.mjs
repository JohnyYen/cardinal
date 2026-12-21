// Shared parsing, validation, and deterministic grading for Skill eval cases.
// Used by scripts/eval-skill.mjs and scripts/lint-skills.mjs.
//
// The case file is the YAML subset documented in
// skills/skill-eval/references/eval-method.md. This parser intentionally
// supports only that subset: lists of mappings, nested lists, block scalars,
// quoted and plain scalars, and comments.

const CASE_KINDS = new Set(["output", "activation"])
const CRITERION_KINDS = new Set(["invariant", "objective"])
const GRADERS = new Set(["code", "judge", "human"])
const ACTIVATION_EXPECTATIONS = new Set(["skill-loaded", "skill-not-loaded"])

export const CHECK_TYPES = Object.freeze([
  "max-word-ratio",
  "required-patterns",
  "forbidden-patterns",
  "unchanged-sentences",
])

export function parseEvalCases(text) {
  if (typeof text !== "string" || !text.trim()) {
    return { cases: [], errors: ["eval case file is empty"] }
  }
  try {
    const lines = text.split(/\r?\n/)
    const start = nextContentLine(lines, 0)
    if (start >= lines.length) return { cases: [], errors: ["eval case file has no cases"] }
    const [value, end] = parseBlock(lines, start, indentOf(lines[start]))
    if (nextContentLine(lines, end) < lines.length) {
      throw new Error(`unexpected content at line ${nextContentLine(lines, end) + 1}`)
    }
    if (!Array.isArray(value)) {
      return { cases: [], errors: ["eval case file must be a YAML list of cases"] }
    }
    return { cases: value, errors: [] }
  } catch (error) {
    return { cases: [], errors: [error instanceof Error ? error.message : String(error)] }
  }
}

export function validateCases(cases, _options = {}) {
  const errors = []
  const warnings = []

  if (!Array.isArray(cases)) return { errors: ["cases must be a list"], warnings }
  if (cases.length === 0) errors.push("the case file has no cases")

  const seenCaseIds = new Set()
  let holdouts = 0

  cases.forEach((entry, index) => {
    const label = `case ${describeCase(entry, index)}`
    if (!isRecord(entry)) {
      errors.push(`${label} must be a mapping`)
      return
    }

    const id = entry.id
    if (typeof id !== "string" || !id.trim()) errors.push(`${label} requires an id`)
    else if (seenCaseIds.has(id)) errors.push(`duplicate case id "${id}"`)
    else seenCaseIds.add(id)

    if (!CASE_KINDS.has(entry.kind)) errors.push(`${label} kind must be one of output|activation`)
    if (typeof entry.request !== "string" || !entry.request.trim()) errors.push(`${label} requires a request`)
    if (entry.kind === "activation" && !ACTIVATION_EXPECTATIONS.has(entry.expect)) {
      errors.push(`${label} activation cases require expect: skill-loaded|skill-not-loaded`)
    }
    if (entry.source !== undefined && typeof entry.source !== "string") errors.push(`${label} source must be a string`)
    if (entry.input !== undefined && typeof entry.input !== "string") errors.push(`${label} input must be a string`)

    if (typeof entry.holdout !== "boolean") errors.push(`${label} requires holdout: true|false`)
    else if (entry.holdout) holdouts += 1

    if (!Number.isInteger(entry.runs) || entry.runs < 3) {
      errors.push(`${label} needs runs >= 3: skill-eval requires at least 3 runs per arm`)
    }

    if (!Array.isArray(entry.criteria) || entry.criteria.length === 0) {
      errors.push(`${label} requires at least one criterion`)
      return
    }

    const seenCriteria = new Set()
    let invariants = 0

    entry.criteria.forEach((criterion, criterionIndex) => {
      const criterionLabel = `${label} criterion ${criterion?.id ?? criterionIndex + 1}`
      if (!isRecord(criterion)) {
        errors.push(`${criterionLabel} must be a mapping`)
        return
      }

      if (typeof criterion.id !== "string" || !criterion.id.trim()) errors.push(`${criterionLabel} requires an id`)
      else if (seenCriteria.has(criterion.id)) errors.push(`${label} has duplicate criterion id "${criterion.id}"`)
      else seenCriteria.add(criterion.id)

      if (!CRITERION_KINDS.has(criterion.kind)) errors.push(`${criterionLabel} kind must be invariant|objective`)
      if (criterion.kind === "invariant") invariants += 1
      if (typeof criterion.question !== "string" || !criterion.question.trim()) {
        errors.push(`${criterionLabel} requires a binary question`)
      }
      if (!GRADERS.has(criterion.grader)) errors.push(`${criterionLabel} grader must be code|judge|human`)

      if (criterion.grader === "code") validateCheck(criterion.check, criterionLabel, entry, errors)
      if (criterion.grader === "judge" && criterion.check !== undefined) {
        errors.push(`${criterionLabel} is judge-graded and must not declare a code check`)
      }
      if (
        criterion.checklist !== undefined &&
        (!Array.isArray(criterion.checklist) || criterion.checklist.some((item) => typeof item !== "string" || !item.trim()))
      ) {
        errors.push(`${criterionLabel} checklist must be a list of non-empty strings`)
      }
    })

    if (invariants === 0) errors.push(`${label} needs at least one invariant criterion`)
  })

  if (cases.length > 0) {
    if (holdouts === 0) errors.push("holdout: at least one case must be marked holdout")
    else if (holdouts < 2 || holdouts > 3) warnings.push(`holdout: ${holdouts} holdout case(s); skill-eval keeps 2-3`)
  }

  return { errors, warnings }
}

export function gradeCase(caseEntry, output) {
  const criteria = Array.isArray(caseEntry?.criteria) ? caseEntry.criteria : []
  return criteria.map((criterion) => {
    const base = { caseId: caseEntry.id, criterionId: criterion.id, kind: criterion.kind, grader: criterion.grader }
    if (criterion.grader !== "code") return { ...base, status: "ungraded", reason: `needs ${criterion.grader} grader` }
    if (typeof output !== "string") return { ...base, status: "ungraded", reason: "no recorded output" }
    const result = runCheck(criterion.check, caseEntry, output)
    return { ...base, status: result.ok ? "pass" : "fail", reason: result.reason }
  })
}

export function runCheck(check, caseEntry, output) {
  const source = typeof caseEntry?.source === "string" ? caseEntry.source : ""
  switch (check?.type) {
    case "max-word-ratio": {
      if (!source.trim()) return { ok: false, reason: "case has no source" }
      const ratio = countWords(output) / countWords(source)
      const ok = ratio <= check.ratio
      return { ok, reason: `${ratio.toFixed(2)} ${ok ? "<=" : ">"} ${check.ratio}` }
    }
    case "required-patterns": {
      for (const pattern of check.patterns ?? []) {
        const regex = new RegExp(pattern, check.ignoreCase ? "i" : "")
        if (!regex.test(output)) return { ok: false, reason: `missing pattern ${JSON.stringify(pattern)}` }
      }
      return { ok: true, reason: "all required patterns present" }
    }
    case "forbidden-patterns": {
      for (const pattern of check.patterns ?? []) {
        const regex = new RegExp(pattern, check.ignoreCase ? "i" : "")
        if (regex.test(output)) return { ok: false, reason: `forbidden pattern ${JSON.stringify(pattern)} matched` }
      }
      return { ok: true, reason: "no forbidden pattern matched" }
    }
    case "unchanged-sentences": {
      if (!source.trim()) return { ok: false, reason: "case has no source" }
      const sourceSentences = splitSentences(source)
      const normalizedOutput = normalizeWhitespace(output)
      for (const index of check.sentences ?? []) {
        const sentence = sourceSentences[index - 1]
        if (!sentence) return { ok: false, reason: `source has no sentence ${index}` }
        if (!normalizedOutput.includes(normalizeWhitespace(sentence))) {
          return { ok: false, reason: `sentence ${index} changed` }
        }
      }
      return { ok: true, reason: `sentences ${check.sentences.join(", ")} unchanged` }
    }
    default:
      return { ok: false, reason: `unsupported check type ${JSON.stringify(check?.type)}` }
  }
}

export function countWords(text) {
  return normalizeWhitespace(text).split(" ").filter(Boolean).length
}

export function normalizeWhitespace(text) {
  return String(text).replace(/\s+/g, " ").trim()
}

export function splitSentences(text) {
  return normalizeWhitespace(text)
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function validateCheck(check, label, caseEntry, errors) {
  if (!isRecord(check)) {
    errors.push(`${label} is code-graded and requires a check`)
    return
  }
  const type = check.type
  if (!CHECK_TYPES.includes(type)) {
    errors.push(`${label} check type "${type}" is not one of ${CHECK_TYPES.join(", ")}`)
    return
  }
  if (type === "max-word-ratio") {
    if (typeof check.ratio !== "number" || !(check.ratio > 0) || check.ratio > 1) {
      errors.push(`${label} max-word-ratio needs a ratio between 0 and 1`)
    }
    if (typeof caseEntry.source !== "string" || !caseEntry.source.trim()) {
      errors.push(`${label} max-word-ratio needs a case source`)
    }
  }
  if (type === "required-patterns" || type === "forbidden-patterns") {
    if (!Array.isArray(check.patterns) || check.patterns.length === 0 || check.patterns.some((pattern) => typeof pattern !== "string" || !pattern)) {
      errors.push(`${label} ${type} needs a non-empty patterns list`)
    } else {
      for (const pattern of check.patterns) {
        try {
          new RegExp(pattern)
        } catch (error) {
          errors.push(`${label} pattern ${JSON.stringify(pattern)} is not a valid regular expression: ${error.message}`)
        }
      }
    }
    if (check.ignoreCase !== undefined && typeof check.ignoreCase !== "boolean") {
      errors.push(`${label} ${type} ignoreCase must be a boolean`)
    }
  }
  if (type === "unchanged-sentences") {
    if (!Array.isArray(check.sentences) || check.sentences.length === 0 || check.sentences.some((index) => !Number.isInteger(index) || index < 1)) {
      errors.push(`${label} unchanged-sentences needs positive sentence indexes`)
    }
    if (typeof caseEntry.source !== "string" || !caseEntry.source.trim()) {
      errors.push(`${label} unchanged-sentences needs a case source`)
    }
  }
}

function describeCase(entry, index) {
  if (isRecord(entry) && typeof entry.id === "string" && entry.id.trim()) return `"${entry.id}"`
  return `#${index + 1}`
}

function parseBlock(lines, index, indent) {
  return lines[index].trim().startsWith("- ") ? parseSequence(lines, index, indent) : parseMapping(lines, index, indent)
}

function parseMapping(lines, index, indent) {
  const mapping = {}
  for (;;) {
    index = nextContentLine(lines, index)
    if (index >= lines.length) break
    const line = lines[index]
    if (indentOf(line) !== indent || line.trim().startsWith("- ")) break
    index = assignEntry(mapping, line.trim(), lines, index + 1, indent)
  }
  return [mapping, index]
}

function parseSequence(lines, index, indent) {
  const items = []
  for (;;) {
    index = nextContentLine(lines, index)
    if (index >= lines.length) break
    const line = lines[index]
    if (indentOf(line) !== indent || !line.trim().startsWith("- ")) break
    const rest = line.trim().slice(2).trim()
    index += 1

    if (rest === "") {
      const childIndex = nextContentLine(lines, index)
      if (childIndex < lines.length && indentOf(lines[childIndex]) > indent) {
        const [child, after] = parseBlock(lines, childIndex, indentOf(lines[childIndex]))
        items.push(child)
        index = after
      } else {
        items.push(null)
      }
      continue
    }

    if (findKeySeparator(rest) !== -1) {
      const item = {}
      index = assignEntry(item, rest, lines, index, indent + 2)
      for (;;) {
        const continuation = nextContentLine(lines, index)
        if (continuation >= lines.length) break
        const nextLine = lines[continuation]
        if (indentOf(nextLine) !== indent + 2 || nextLine.trim().startsWith("- ")) break
        index = assignEntry(item, nextLine.trim(), lines, continuation + 1, indent + 2)
      }
      items.push(item)
    } else {
      items.push(parseScalar(rest))
    }
  }
  return [items, index]
}

function assignEntry(target, text, lines, nextIndex, keyIndent) {
  const entry = splitKeyValue(text)
  if (!entry) throw new Error(`invalid entry "${text}"`)
  const { key, value } = entry

  if (value === "|" || value === ">") {
    const [block, after] = parseBlockScalar(lines, nextIndex, keyIndent, value)
    target[key] = block
    return after
  }
  if (value === "") {
    const childIndex = nextContentLine(lines, nextIndex)
    if (childIndex < lines.length && indentOf(lines[childIndex]) > keyIndent) {
      const [child, after] = parseBlock(lines, childIndex, indentOf(lines[childIndex]))
      target[key] = child
      return after
    }
    target[key] = ""
    return nextIndex
  }
  target[key] = parseScalar(value)
  return nextIndex
}

function parseBlockScalar(lines, index, keyIndent, style) {
  const collected = []
  let cursor = index
  while (cursor < lines.length) {
    const raw = lines[cursor]
    if (raw.trim() === "") {
      collected.push("")
      cursor += 1
      continue
    }
    if (indentOf(raw) <= keyIndent) break
    collected.push(raw)
    cursor += 1
  }
  while (collected.length > 0 && collected[collected.length - 1] === "") collected.pop()

  const contentIndent = collected.length
    ? Math.min(...collected.filter((line) => line.trim() !== "").map(indentOf))
    : 0
  const dedented = collected.map((line) => (line.trim() === "" ? "" : line.slice(contentIndent)))
  const content = style === "|" ? dedented.join("\n") : foldLines(dedented)
  return [`${content}\n`, cursor]
}

function foldLines(lines) {
  let result = ""
  for (const line of lines) {
    if (line === "") result += "\n"
    else result += `${result && !result.endsWith("\n") ? " " : ""}${line}`
  }
  return result
}

function splitKeyValue(text) {
  const separator = findKeySeparator(text)
  if (separator <= 0) return undefined
  return { key: text.slice(0, separator).trim(), value: text.slice(separator + 1).trim() }
}

function findKeySeparator(text) {
  let quote = null
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quote) {
      if (char === "\\" && quote === '"') index += 1
      else if (char === quote) quote = null
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === ":") {
      return index
    }
  }
  return -1
}

function parseScalar(value) {
  const trimmed = value.trim()
  if (!trimmed) return ""
  if (trimmed.startsWith('"')) {
    try {
      return JSON.parse(trimmed)
    } catch {
      return trimmed.replace(/^"|"$/g, "")
    }
  }
  if (trimmed.startsWith("'")) {
    return trimmed.replace(/^'|'$/g, "").replace(/''/g, "'")
  }
  if (trimmed === "true") return true
  if (trimmed === "false") return false
  if (trimmed === "null" || trimmed === "~") return null
  if (/^-?\d+$/.test(trimmed)) return Number(trimmed)
  if (/^-?\d+\.\d+$/.test(trimmed)) return Number(trimmed)
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed)
    } catch {
      // Not JSON; keep the raw text so validation can report it.
    }
  }
  return trimmed
}

function nextContentLine(lines, index) {
  let cursor = index
  while (cursor < lines.length && stripComment(lines[cursor]).trim() === "") cursor += 1
  return cursor
}

function stripComment(line) {
  let quote = null
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (quote) {
      if (char === "\\" && quote === '"') index += 1
      else if (char === quote) quote = null
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === "#" && (index === 0 || /\s/.test(line[index - 1]))) {
      return line.slice(0, index)
    }
  }
  return line
}

function indentOf(line) {
  return line.match(/^ */)[0].length
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
