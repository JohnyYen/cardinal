import assert from "node:assert/strict"
import test from "node:test"
import { codeIntelligenceFailure, codeIntelligenceSuccess } from "../../src/core/code-intelligence/contracts.ts"
import { CodeGraphCliAdapter } from "../../src/adapters/codegraph/codegraph-cli.ts"

function fakeRunner(overrides = {}) {
  const calls = []
  return {
    calls,
    run: async (args, options) => {
      calls.push({ args: [...args], options })
      const handler = overrides[args[0]]
      if (handler) return handler(args, options)
      return codeIntelligenceFailure("COMMAND_FAILED", `Unexpected command: ${args.join(" ")}`)
    },
  }
}

const ok = (stdout) => codeIntelligenceSuccess({ stdout, stderr: "", exitCode: 0 })

test("detects CodeGraph and parses its version", async (t) => {
  const runner = fakeRunner({ "--version": async () => ok("1.6.2\n") })
  const adapter = new CodeGraphCliAdapter({ runner })

  const detected = await adapter.detect()

  assert.equal(detected.ok, true)
  assert.deepEqual(detected.value, { available: true, version: "1.6.2" })
  assert.deepEqual(runner.calls[0].args, ["--version"])
})

test("reports unavailable detection instead of throwing", async (t) => {
  const runner = fakeRunner({ "--version": async () => codeIntelligenceFailure("COMMAND_FAILED", "not installed") })
  const adapter = new CodeGraphCliAdapter({ runner })

  const detected = await adapter.detect()

  assert.equal(detected.ok, true)
  assert.equal(detected.value.available, false)
  assert.match(detected.value.reason, /not installed/)
})

test("parses CodeGraph status JSON", async (t) => {
  const runner = fakeRunner({
    status: async () =>
      ok(JSON.stringify({ initialized: true, version: "1.6.2", files: 12, symbols: 34 })),
  })
  const adapter = new CodeGraphCliAdapter({ runner })

  const status = await adapter.status("/project")

  assert.equal(status.ok, true)
  assert.equal(status.value.initialized, true)
  assert.equal(status.value.files, 12)
  assert.equal(status.value.symbols, 34)
  assert.deepEqual(runner.calls[0], { args: ["status", "--json", "/project"], options: { cwd: "/project" } })
})

test("normalizes CodeGraph query results", async (t) => {
  const runner = fakeRunner({
    query: async () =>
      ok(
        JSON.stringify([
          {
            node: { name: "authenticate", kind: "function", filePath: "src/auth.ts", startLine: 12 },
            score: 101,
          },
          { symbol: "login", file: "src/login.ts", startLine: 4 },
        ]),
      ),
  })
  const adapter = new CodeGraphCliAdapter({ runner })

  const explored = await adapter.explore({ projectRoot: "/project", query: "auth flow", limit: 5, maxFiles: 3 })

  assert.equal(explored.ok, true)
  assert.deepEqual(explored.value, [
    { path: "src/auth.ts", line: 12, symbol: "authenticate", excerpt: "function authenticate" },
    { path: "src/login.ts", line: 4, symbol: "login", excerpt: "login" },
  ])
  assert.deepEqual(runner.calls[0].args, ["query", "auth flow", "--path", "/project", "--limit", "5", "--json"])
})

test("falls back to CodeGraph explore text when query returns no entries", async (t) => {
  const runner = fakeRunner({
    query: async () => ok("[]"),
    explore: async () => ok("authenticate source\ncall path"),
  })
  const adapter = new CodeGraphCliAdapter({ runner })

  const explored = await adapter.explore({ projectRoot: "/project", query: "auth flow", maxFiles: 3 })

  assert.equal(explored.ok, true)
  assert.equal(explored.value[0].path, "/project")
  assert.match(explored.value[0].excerpt, /authenticate source/)
  assert.deepEqual(runner.calls[1].args, ["explore", "auth flow", "--path", "/project", "--max-files", "3"])
})

test("delegates explicit initialization and surfaces command failure", async (t) => {
  const successRunner = fakeRunner({ init: async () => ok("indexed 10 files") })
  const failureRunner = fakeRunner({
    init: async () => codeIntelligenceFailure("COMMAND_FAILED", "initialization failed"),
  })

  const initialized = await new CodeGraphCliAdapter({ runner: successRunner }).initialize("/project")
  const failed = await new CodeGraphCliAdapter({ runner: failureRunner }).initialize("/project")

  assert.equal(initialized.ok, true)
  assert.equal(initialized.value.initialized, true)
  assert.match(initialized.value.output, /indexed 10 files/)
  assert.deepEqual(successRunner.calls[0].args, ["init", "-y", "/project"])
  assert.equal(failed.ok, false)
  assert.equal(failed.error.code, "COMMAND_FAILED")
})
