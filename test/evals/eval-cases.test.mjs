import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { countWords, gradeCase, parseEvalCases, splitSentences, validateCases } from "../../scripts/lib/eval-cases.mjs"

const projectRoot = fileURLToPath(new URL("../../", import.meta.url))
const repositoryCases = readFileSync(path.join(projectRoot, "evals", "unslop", "cases.yaml"), "utf8")

function criterion(overrides = {}) {
  return {
    id: "check",
    kind: "invariant",
    question: "Does it hold?",
    grader: "code",
    check: { type: "max-word-ratio", ratio: 0.5 },
    ...overrides,
  }
}

function makeCase(criteria, source = "one two three four five six seven eight") {
  return { id: "T-01", kind: "output", request: "Do it.", source, criteria, holdout: false, runs: 3 }
}

test("parses the repository eval case file", () => {
  const { cases, errors } = parseEvalCases(repositoryCases)

  assert.deepEqual(errors, [])
  assert.equal(cases.length, 5)
  assert.equal(cases[0].id, "U-01-broad-cleanup")
  assert.match(cases[0].source, /fast-paced world/)
  assert.equal(cases[0].criteria[0].check.type, "max-word-ratio")
  assert.equal(cases.find((entry) => entry.id === "U-04-voice").holdout, true)
})

test("the repository eval case file satisfies the skill-eval rules", () => {
  const { cases } = parseEvalCases(repositoryCases)
  const { errors, warnings } = validateCases(cases, { skillName: "unslop" })

  assert.deepEqual(errors, [])
  assert.deepEqual(warnings, [])
  assert.equal(cases.filter((entry) => entry.holdout).length, 2)
})

test("rejects a case that runs fewer than three times per arm", () => {
  const { errors } = validateCases([{ ...makeCase([criterion()], "one two three four"), runs: 1 }])

  assert.ok(errors.some((error) => /runs >= 3/.test(error)), errors.join("\n"))
})

test("rejects duplicate case and criterion ids", () => {
  const duplicateCase = makeCase([criterion()])
  const duplicateCriterion = makeCase([criterion(), criterion()])
  const { errors } = validateCases([duplicateCase, duplicateCase, duplicateCriterion])

  assert.ok(errors.some((error) => /duplicate case id "T-01"/.test(error)), errors.join("\n"))
  assert.ok(errors.some((error) => /duplicate criterion id "check"/.test(error)), errors.join("\n"))
})

test("rejects a code criterion without a check and a case without an invariant", () => {
  const noCheck = makeCase([criterion({ check: undefined })])
  const noInvariant = makeCase([criterion({ id: "objective", kind: "objective" })])
  const { errors } = validateCases([noCheck, noInvariant])

  assert.ok(errors.some((error) => /code-graded and requires a check/.test(error)), errors.join("\n"))
  assert.ok(errors.some((error) => /at least one invariant/.test(error)), errors.join("\n"))
})

test("rejects an activation case without an expectation", () => {
  const { errors } = validateCases([{ ...makeCase([criterion()]), kind: "activation" }])

  assert.ok(errors.some((error) => /activation cases require expect/.test(error)), errors.join("\n"))
})

test("grades a word-ratio objective deterministically", () => {
  const wordRatio = criterion({ id: "shorter", kind: "objective", check: { type: "max-word-ratio", ratio: 0.5 } })

  assert.equal(gradeCase(makeCase([wordRatio]), "one two three four")[0].status, "pass")
  assert.equal(gradeCase(makeCase([wordRatio]), "one two three four five")[0].status, "fail")
})

test("grades required patterns and unchanged sentences deterministically", () => {
  const patterns = criterion({
    id: "hedges",
    check: { type: "required-patterns", patterns: ["40%", "\\bmay\\b"], ignoreCase: true },
  })
  const unchanged = criterion({ id: "scope", check: { type: "unchanged-sentences", sentences: [1, 3] } })
  const source = "First sentence. Second sentence changes. Third sentence."

  assert.equal(gradeCase(makeCase([patterns]), "We believe 40% may churn.")[0].status, "pass")
  assert.equal(gradeCase(makeCase([patterns]), "40 percent churn.")[0].status, "fail")
  assert.equal(gradeCase(makeCase([unchanged], source), "First sentence. Second sentence changed. Third sentence.")[0].status, "pass")
  assert.equal(gradeCase(makeCase([unchanged], source), "First sentence changed. Second sentence changed. Third sentence.")[0].status, "fail")
})

test("reports judge and human criteria as ungraded, never as passed", () => {
  const judge = criterion({ id: "claims", grader: "judge" })
  const human = criterion({ id: "voice", grader: "human" })
  const results = gradeCase(makeCase([judge, human]), "any output")

  assert.deepEqual(results.map((result) => result.status), ["ungraded", "ungraded"])
  assert.match(results[0].reason, /judge/)
  assert.match(results[1].reason, /human/)
})

test("reports a code criterion with no recorded output as ungraded", () => {
  const [result] = gradeCase(makeCase([criterion()]), undefined)

  assert.equal(result.status, "ungraded")
  assert.match(result.reason, /no recorded output/)
})

test("counts words and splits sentences after whitespace normalization", () => {
  assert.equal(countWords("  one\ntwo   three "), 3)
  assert.deepEqual(splitSentences("First.  Second!\nThird?"), ["First.", "Second!", "Third?"])
})
