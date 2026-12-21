import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const projectRoot = fileURLToPath(new URL("../../", import.meta.url))
const evalScript = path.join(projectRoot, "scripts", "eval-skill.mjs")
const fakeRunner = path.join(projectRoot, "fixtures", "fake-eval-runner.mjs")
const runnerCommand = `"${process.execPath}" "${fakeRunner}"`

const CASES = `
- id: D-01-tighten
  kind: output
  request: "Tighten this."
  source: |
    Alpha beta gamma delta. Epsilon zeta eta theta.
  criteria:
    - id: shorter
      kind: objective
      question: At most 80% of the words.
      grader: code
      check:
        type: max-word-ratio
        ratio: 0.8
    - id: first-sentence
      kind: invariant
      question: The first sentence is unchanged.
      grader: code
      check:
        type: unchanged-sentences
        sentences: [1]
  holdout: false
  runs: 3

- id: D-02-holdout
  kind: output
  request: "Tighten this too."
  source: |
    One two three four. Five six seven eight.
  criteria:
    - id: shorter
      kind: objective
      question: At most 80% of the words.
      grader: code
      check:
        type: max-word-ratio
        ratio: 0.8
    - id: first-sentence
      kind: invariant
      question: The first sentence is unchanged.
      grader: code
      check:
        type: unchanged-sentences
        sentences: [1]
  holdout: true
  runs: 3
`

function runEval(...args) {
  return spawnSync(process.execPath, [evalScript, ...args], { cwd: projectRoot, encoding: "utf8" })
}

function setupRoot(t, { cases = CASES } = {}) {
  const root = mkdtempSync(path.join(os.tmpdir(), "cardinal-eval-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(path.join(root, "evals", "demo"), { recursive: true })
  writeFileSync(path.join(root, "evals", "demo", "cases.yaml"), cases)
  return root
}

test("records runs through an external runner and keeps a passing Skill", (t) => {
  const root = setupRoot(t)
  const result = runEval("demo", "--root", root, "--runner", runnerCommand, "--json")

  assert.equal(result.status, 0, result.stderr)
  const report = JSON.parse(result.stdout)
  assert.equal(report.verdict, "keep")
  assert.equal(report.runs.with, 6)
  assert.equal(report.runs.without, 6)
  assert.equal(report.cases[0].criteria.find((entry) => entry.id === "shorter").with.pass, 3)
  assert.ok(existsSync(path.join(root, "evals", "demo", "runs", "D-01-tighten", "with", "run-3.md")))
})

test("reports no pass rate and a blocked verdict when no runs exist", (t) => {
  const root = setupRoot(t)
  const result = runEval("demo", "--root", root)

  assert.equal(result.status, 0)
  assert.match(result.stdout, /No recorded runs/)
  assert.match(result.stdout, /Verdict: blocked/)
  assert.doesNotMatch(result.stdout, /\d+%/)
})

test("--require-runs fails when nothing was recorded", (t) => {
  const root = setupRoot(t)
  const result = runEval("demo", "--root", root, "--require-runs")

  assert.equal(result.status, 1)
  assert.match(result.stdout, /--require-runs/)
})

test("--strict promotes method warnings to errors", (t) => {
  const root = setupRoot(t)
  const result = runEval("demo", "--root", root, "--strict")

  assert.equal(result.status, 1)
  assert.match(result.stdout, /strict: holdout/)
})

test("detects an invariant regression against a baseline", (t) => {
  const root = setupRoot(t)
  const recorded = runEval("demo", "--root", root, "--runner", runnerCommand, "--update-baseline", "--json")

  assert.equal(recorded.status, 0, recorded.stderr)
  const firstReport = JSON.parse(recorded.stdout)
  assert.equal(firstReport.verdict, "keep")
  assert.equal(firstReport.baseline.written, true)

  const baseline = JSON.parse(readFileSync(path.join(root, "evals", "demo", "baseline.json"), "utf8"))
  assert.equal(baseline.cases["D-01-tighten"].with["first-sentence"], 1)

  const runFile = path.join(root, "evals", "demo", "runs", "D-01-tighten", "with", "run-1.md")
  writeFileSync(runFile, "Changed first sentence. Epsilon.\n")

  const regressed = runEval("demo", "--root", root, "--json")
  assert.equal(regressed.status, 1)
  const report = JSON.parse(regressed.stdout)
  assert.equal(report.verdict, "revert")
  assert.equal(report.baseline.regressions.length, 1)
  assert.equal(report.baseline.regressions[0].criterionId, "first-sentence")
})

test("rejects an invalid case file before grading", (t) => {
  const root = setupRoot(t, {
    cases: `
- id: D-01-broken
  kind: output
  request: "Do it."
  criteria:
    - id: only
      kind: objective
      question: Shorter.
      grader: code
      check:
        type: max-word-ratio
        ratio: 0.5
  holdout: false
  runs: 1
`,
  })
  const result = runEval("demo", "--root", root)

  assert.equal(result.status, 1)
  assert.match(result.stdout, /runs >= 3/)
  assert.match(result.stdout, /at least one invariant/)
})
