#!/usr/bin/env node
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { gradeCase, parseEvalCases, validateCases } from "./lib/eval-cases.mjs"

const ARMS = ["without", "with"]
const ARM_LABEL = { without: "Arm B (no skill)", with: "Arm A (skill)" }
const RUNNER_TIMEOUT_MS = 300_000

function main() {
  let options
  try {
    options = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    printUsage()
    return 1
  }
  if (options.help) {
    printUsage()
    return 0
  }

  const root = path.resolve(options.root ?? path.join(import.meta.dirname, ".."))
  if (!options.all && !options.skill) {
    printUsage()
    return 1
  }

  const targets = options.all ? listEvalTargets(root) : [options.skill]
  if (options.all && targets.length === 0) {
    if (!options.json) console.log("No eval case files found under evals/.")
    else console.log(JSON.stringify([]))
    return 0
  }

  const reports = []
  let exitCode = 0
  for (const skill of targets) {
    const result = runSkill(skill, root, options)
    reports.push(result.report)
    exitCode = Math.max(exitCode, result.code)
  }

  if (options.json) console.log(JSON.stringify(options.all ? reports : reports[0], null, 2))
  else for (const report of reports) console.log(renderReport(report))
  return exitCode
}

function parseArgs(argv) {
  const options = {
    all: false,
    strict: false,
    json: false,
    updateBaseline: false,
    requireRuns: false,
    force: false,
    help: false,
  }
  const positionals = []

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    switch (arg) {
      case "--all":
        options.all = true
        break
      case "--strict":
        options.strict = true
        break
      case "--json":
        options.json = true
        break
      case "--update-baseline":
        options.updateBaseline = true
        break
      case "--require-runs":
        options.requireRuns = true
        break
      case "--force":
        options.force = true
        break
      case "--help":
      case "-h":
        options.help = true
        break
      case "--root":
        options.root = requireValue(argv, ++index, arg)
        break
      case "--cases":
        options.cases = requireValue(argv, ++index, arg)
        break
      case "--runs":
        options.runs = requireValue(argv, ++index, arg)
        break
      case "--baseline":
        options.baseline = requireValue(argv, ++index, arg)
        break
      case "--runner":
        options.runner = requireValue(argv, ++index, arg)
        break
      case "--runs-per-case": {
        const value = Number(requireValue(argv, ++index, arg))
        if (!Number.isInteger(value) || value < 1) throw new Error("--runs-per-case needs a positive integer")
        options.runsPerCase = value
        break
      }
      default:
        if (arg.startsWith("--")) throw new Error(`unknown option ${arg}`)
        positionals.push(arg)
    }
  }

  if (positionals.length > 1) throw new Error(`unexpected argument ${positionals[1]}`)
  options.skill = positionals[0]
  return options
}

function requireValue(argv, index, flag) {
  const value = argv[index]
  if (!value || value.startsWith("--")) throw new Error(`${flag} needs a value`)
  return value
}

function listEvalTargets(root) {
  const evalsRoot = path.join(root, "evals")
  if (!existsSync(evalsRoot)) return []
  return readdirSync(evalsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

function runSkill(skill, root, options) {
  const casesPath = resolvePath(root, options.cases ?? path.join("evals", skill, "cases.yaml"))
  const runsDir = resolvePath(root, options.runs ?? path.join("evals", skill, "runs"))
  const baselinePath = resolvePath(root, options.baseline ?? path.join("evals", skill, "baseline.json"))
  const skillPath = path.join(root, "skills", skill, "SKILL.md")

  const report = {
    skill,
    casesPath,
    runsDir,
    baselinePath,
    status: "ok",
    errors: [],
    warnings: [],
    cases: [],
    counts: { cases: 0, holdouts: 0, code: 0, judge: 0, human: 0 },
    runs: { with: 0, without: 0 },
    baseline: { present: false, regressions: [], declines: [] },
    verdict: "blocked",
    reasons: [],
  }

  if (!existsSync(casesPath)) {
    report.status = "invalid"
    report.errors.push("eval case file not found")
    return { code: 1, report }
  }

  const parsed = parseEvalCases(readFileSync(casesPath, "utf8"))
  const validation = validateCases(parsed.cases, { skillName: skill })
  report.errors.push(...parsed.errors, ...validation.errors)
  report.warnings.push(...validation.warnings)

  if (report.errors.length > 0) {
    report.status = "invalid"
    return { code: 1, report }
  }
  if (options.strict && report.warnings.length > 0) {
    report.status = "invalid"
    report.errors.push(...report.warnings.map((warning) => `strict: ${warning}`))
    return { code: 1, report }
  }

  let runnerFailures = 0
  if (options.runner) {
    const recorded = recordRuns({ skill, skillPath, cases: parsed.cases, runsDir, runner: options.runner, root, options })
    runnerFailures = recorded.failures
  }

  const runs = loadRuns(runsDir, parsed.cases)
  report.cases = evaluateCases(parsed.cases, runs)
  report.counts = countCriteria(report.cases)
  report.runs = {
    with: sumRuns(report.cases, "with"),
    without: sumRuns(report.cases, "without"),
  }

  const verdict = computeVerdict(report.cases)
  report.verdict = verdict.verdict
  report.reasons = verdict.reasons

  const baseline = readBaseline(baselinePath)
  if (baseline) {
    report.baseline.present = true
    const comparison = compareBaseline(report.cases, baseline)
    report.baseline.regressions = comparison.regressions
    report.baseline.declines = comparison.declines
    if (comparison.regressions.length > 0) {
      report.verdict = "revert"
      report.reasons.push(`${comparison.regressions.length} invariant regression(s) against the baseline`)
    } else if (comparison.declines.length > 0 && report.verdict === "keep") {
      report.verdict = "revise"
      report.reasons.push(`${comparison.declines.length} objective decline(s) against the baseline`)
    }
  }

  if (options.updateBaseline) {
    const hasRuns = report.runs.with + report.runs.without > 0
    const invariantFailure = report.reasons.some((reason) => reason.includes("invariant"))
    if (!hasRuns) {
      report.errors.push("cannot update the baseline without recorded runs")
      report.status = "invalid"
      return { code: 1, report }
    }
    if (invariantFailure || report.verdict === "revert") {
      report.errors.push("cannot update the baseline while an invariant fails or regresses")
      report.status = "invalid"
      return { code: 1, report }
    }
    writeBaseline(baselinePath, skill, report.cases)
    report.baseline.present = true
    report.baseline.written = true
  }

  let code = 0
  if (runnerFailures > 0) code = 1
  if (report.verdict === "revert") code = 1
  if (options.requireRuns && report.runs.with + report.runs.without === 0) {
    report.reasons.push("--require-runs was set and no runs were recorded")
    code = 1
  }
  return { code, report }
}

function resolvePath(root, target) {
  return path.isAbsolute(target) ? target : path.resolve(root, target)
}

function recordRuns({ skill, skillPath, cases, runsDir, runner, root, options }) {
  let failures = 0
  for (const caseEntry of cases) {
    const runCount = options.runsPerCase ?? caseEntry.runs ?? 3
    for (const arm of ARMS) {
      const armDir = path.join(runsDir, caseEntry.id, arm)
      mkdirSync(armDir, { recursive: true })
      for (let run = 1; run <= runCount; run += 1) {
        const file = path.join(armDir, `run-${run}.md`)
        if (existsSync(file) && !options.force) {
          console.error(`kept existing ${path.relative(root, file)} (use --force to replace)`)
          continue
        }
        const payload = {
          skill,
          skillPath,
          caseId: caseEntry.id,
          arm,
          run,
          request: caseEntry.request,
          source: caseEntry.source ?? caseEntry.input ?? "",
          expect: caseEntry.expect ?? null,
        }
        const result = spawnSync(runner, {
          shell: true,
          cwd: root,
          input: JSON.stringify(payload),
          encoding: "utf8",
          timeout: RUNNER_TIMEOUT_MS,
          env: {
            ...process.env,
            CARDINAL_EVAL_SKILL: skill,
            CARDINAL_EVAL_CASE: caseEntry.id,
            CARDINAL_EVAL_ARM: arm,
            CARDINAL_EVAL_RUN: String(run),
          },
        })
        if (result.error) {
          failures += 1
          console.error(`runner failed for ${caseEntry.id}/${arm}/run-${run}: ${result.error.message}`)
          continue
        }
        if (result.status !== 0) {
          failures += 1
          console.error(`runner exited ${result.status} for ${caseEntry.id}/${arm}/run-${run}: ${(result.stderr ?? "").trim()}`)
          continue
        }
        writeFileSync(file, result.stdout)
      }
    }
  }
  return { failures }
}

function loadRuns(runsDir, cases) {
  const runs = new Map(cases.map((caseEntry) => [caseEntry.id, { with: [], without: [] }]))
  if (!existsSync(runsDir)) return runs

  for (const entry of readdirSync(runsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const caseRuns = runs.get(entry.name)
    if (!caseRuns) continue
    for (const arm of ARMS) {
      const armDir = path.join(runsDir, entry.name, arm)
      if (!existsSync(armDir)) continue
      for (const file of readdirSync(armDir).sort()) {
        if (!/\.(md|txt)$/i.test(file)) continue
        caseRuns[arm].push(readFileSync(path.join(armDir, file), "utf8"))
      }
    }
  }
  return runs
}

function evaluateCases(cases, runs) {
  return cases.map((caseEntry) => {
    const caseRuns = runs.get(caseEntry.id) ?? { with: [], without: [] }
    const criteria = new Map()

    for (const criterion of caseEntry.criteria) {
      criteria.set(criterion.id, {
        id: criterion.id,
        kind: criterion.kind,
        grader: criterion.grader,
        with: { pass: 0, graded: 0, total: 0 },
        without: { pass: 0, graded: 0, total: 0 },
      })
    }

    for (const arm of ARMS) {
      for (const output of caseRuns[arm]) {
        for (const result of gradeCase(caseEntry, output)) {
          const criterion = criteria.get(result.criterionId)
          if (!criterion) continue
          criterion[arm].total += 1
          if (result.status === "ungraded") continue
          criterion[arm].graded += 1
          if (result.status === "pass") criterion[arm].pass += 1
        }
      }
    }

    return {
      id: caseEntry.id,
      holdout: caseEntry.holdout === true,
      runs: { with: caseRuns.with.length, without: caseRuns.without.length },
      criteria: [...criteria.values()],
    }
  })
}

function countCriteria(cases) {
  const counts = { cases: cases.length, holdouts: 0, code: 0, judge: 0, human: 0 }
  const seen = new Set()
  for (const caseResult of cases) {
    if (caseResult.holdout) counts.holdouts += 1
    for (const criterion of caseResult.criteria) {
      const key = `${caseResult.id}/${criterion.id}`
      if (seen.has(key)) continue
      seen.add(key)
      counts[criterion.grader] += 1
    }
  }
  return counts
}

function sumRuns(cases, arm) {
  return cases.reduce((total, caseResult) => total + caseResult.runs[arm], 0)
}

function rate(stat) {
  return stat.graded > 0 ? stat.pass / stat.graded : null
}

function percentage(value) {
  return `${Math.round(value * 100)}%`
}

function formatRate(stat) {
  const value = rate(stat)
  return value === null ? "-" : `${stat.pass}/${stat.graded} ${percentage(value)}`
}

function formatDelta(criterion) {
  const withRate = rate(criterion.with)
  const withoutRate = rate(criterion.without)
  if (withRate === null || withoutRate === null) return "-"
  const delta = Math.round((withRate - withoutRate) * 100)
  return `${delta >= 0 ? "+" : ""}${delta}%`
}

function computeVerdict(cases) {
  const hasRuns = cases.some((caseResult) => caseResult.runs.with + caseResult.runs.without > 0)
  if (!hasRuns) return { verdict: "blocked", reasons: ["no recorded runs"] }

  const reasons = []
  let invariantFailure = false
  let missingArm = false
  let ungraded = false
  let objectiveFailure = false

  for (const caseResult of cases) {
    if (caseResult.runs.with === 0 || caseResult.runs.without === 0) missingArm = true
    for (const criterion of caseResult.criteria) {
      const withRate = rate(criterion.with)
      if (criterion.grader !== "code" || criterion.with.total > criterion.with.graded || criterion.without.total > criterion.without.graded) {
        ungraded = true
      }
      if (criterion.kind === "invariant" && withRate !== null && withRate < 1) {
        invariantFailure = true
        reasons.push(`${caseResult.id}/${criterion.id}: invariant pass rate ${percentage(withRate)} in the skill arm`)
      }
      if (criterion.kind === "objective" && withRate !== null && withRate < 1) objectiveFailure = true
    }
  }

  if (invariantFailure) return { verdict: "revert", reasons }
  if (missingArm) return { verdict: "incomplete", reasons: ["some cases have no runs for one arm"] }
  if (ungraded) return { verdict: "incomplete", reasons: ["some criteria need a judge or human grade"] }
  if (objectiveFailure) return { verdict: "revise", reasons: ["objective criteria did not fully pass"] }
  return { verdict: "keep", reasons: [] }
}

function readBaseline(baselinePath) {
  if (!existsSync(baselinePath)) return undefined
  try {
    return JSON.parse(readFileSync(baselinePath, "utf8"))
  } catch {
    return undefined
  }
}

function compareBaseline(cases, baseline) {
  const regressions = []
  const declines = []
  if (!baseline || typeof baseline.cases !== "object" || baseline.cases === null) return { regressions, declines }

  for (const caseResult of cases) {
    const saved = baseline.cases[caseResult.id]
    if (!saved) continue
    for (const criterion of caseResult.criteria) {
      const previous = saved.with?.[criterion.id]
      const current = rate(criterion.with)
      if (typeof previous !== "number" || current === null || current >= previous) continue
      const record = {
        caseId: caseResult.id,
        criterionId: criterion.id,
        kind: criterion.kind,
        previous,
        current,
      }
      if (criterion.kind === "invariant") regressions.push(record)
      else declines.push(record)
    }
  }
  return { regressions, declines }
}

function writeBaseline(baselinePath, skill, cases) {
  const baseline = { version: 1, skill, cases: {} }
  for (const caseResult of cases) {
    const entry = { with: {}, without: {} }
    for (const criterion of caseResult.criteria) {
      for (const arm of ARMS) {
        const value = rate(criterion[arm])
        if (value !== null) entry[arm][criterion.id] = value
      }
    }
    baseline.cases[caseResult.id] = entry
  }
  writeFileSync(baselinePath, `${JSON.stringify(baseline, null, 2)}\n`)
}

function renderReport(report) {
  const lines = []
  lines.push(
    `Skill: ${report.skill}   Cases: ${report.counts.cases} (holdout ${report.counts.holdouts})   Criteria: ${report.counts.code} code, ${report.counts.judge} judge, ${report.counts.human} human`,
  )

  for (const warning of report.warnings) lines.push(`Warning: ${warning}`)
  for (const error of report.errors) lines.push(`Error: ${error}`)

  const hasRuns = report.runs.with + report.runs.without > 0
  if (hasRuns) {
    lines.push("")
    const rows = []
    for (const caseResult of report.cases) {
      for (const criterion of caseResult.criteria) {
        rows.push([
          `${caseResult.holdout ? "* " : ""}${caseResult.id} ${criterion.id}`,
          formatRate(criterion.without),
          formatRate(criterion.with),
          formatDelta(criterion),
          criterion.kind,
        ])
      }
    }
    const headers = ["Criterion", ARM_LABEL.without, ARM_LABEL.with, "Delta", "Kind"]
    const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index].length)))
    const renderRow = (row) => row.map((cell, index) => cell.padEnd(widths[index])).join("  ").trimEnd()
    lines.push(renderRow(headers))
    for (const row of rows) lines.push(renderRow(row))
  } else {
    lines.push("")
    lines.push(`No recorded runs under ${path.relative(process.cwd(), report.runsDir) || report.runsDir}. Nothing was graded, so no pass rate is reported.`)
    lines.push("")
    lines.push("Record outputs for both arms, then run this command again:")
    lines.push(`  ${path.join(report.runsDir, "<case-id>", "without", "run-1.md")}`)
    lines.push(`  ${path.join(report.runsDir, "<case-id>", "with", "run-1.md")}`)
    lines.push(`or let an external runner record them: npm run eval -- ${report.skill} --runner "<command>"`)
  }

  if (hasRuns) {
    const regressions = report.baseline.regressions
    lines.push("")
    lines.push(`Invariant regressions against baseline: ${regressions.length === 0 ? "none" : regressions.map((item) => `${item.caseId}/${item.criterionId} ${percentage(item.previous)} -> ${percentage(item.current)}`).join(", ")}`)
    const ungraded = report.cases.flatMap((caseResult) =>
      caseResult.criteria.filter((criterion) => criterion.grader !== "code").map((criterion) => `${caseResult.id}/${criterion.id} (${criterion.grader})`),
    )
    lines.push(`Ungraded criteria: ${ungraded.length === 0 ? "none" : ungraded.join(", ")}`)
  }

  lines.push("")
  lines.push(`Baseline: ${report.baseline.present ? "present" : "not found"}${report.baseline.written ? " (updated)" : ""}`)
  lines.push(`Verdict: ${report.verdict}${report.reasons.length > 0 ? ` (${report.reasons.join("; ")})` : ""}`)
  return lines.join("\n")
}

function printUsage() {
  console.log(`Usage: node scripts/eval-skill.mjs <skill> [options]
       node scripts/eval-skill.mjs --all [options]

Validates evals/<skill>/cases.yaml, optionally records arm outputs through an
external runner, grades code criteria deterministically, compares against a
baseline, and reports a keep/revise/revert verdict.

Options:
  --root <dir>            Repository root (default: this repository)
  --cases <path>          Case file (default: evals/<skill>/cases.yaml)
  --runs <dir>            Recorded outputs (default: evals/<skill>/runs)
  --baseline <path>       Baseline JSON (default: evals/<skill>/baseline.json)
  --runner <command>      Record runs by invoking a command per case/arm.
                          It reads JSON on stdin and writes the artifact to stdout.
  --runs-per-case <n>     Override the case runs count while recording
  --force                 Replace existing recorded runs
  --update-baseline       Write the baseline from the current graded runs
  --require-runs          Exit 1 when no runs are recorded
  --strict                Treat validation warnings as errors
  --json                  Print the machine-readable report
  --all                   Check every directory under evals/
  -h, --help              Show this help

Recorded runs use evals/<skill>/runs/<case-id>/<with|without>/run-<n>.md.`)
}

process.exitCode = main()
