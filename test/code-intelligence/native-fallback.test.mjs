import assert from "node:assert/strict"
import test from "node:test"
import { exploreNatively } from "../../src/core/code-intelligence/native-fallback.ts"
import { CodeIntelligenceService } from "../../src/core/code-intelligence/service.ts"

const files = {
  "/project/src/authenticate.ts": "export function authenticate(user) {\n  return user.valid\n}\n",
  "/project/src/unrelated.ts": "export function formatDate(value) {\n  return String(value)\n}\n",
  "/project/docs/auth.md": "Authentication guide for the login flow.\n",
}

const reader = {
  listFiles: async () => Object.keys(files),
  readFile: async (file) => files[file] ?? "",
}

test("explores natively by symbol and ranks the matching source first", async () => {
  const result = await exploreNatively({ projectRoot: "/project", query: "authenticate user" }, reader)

  assert.equal(result.ok, true)
  assert.equal(result.value[0].path, "/project/src/authenticate.ts")
  assert.equal(result.value[0].line, 1)
  assert.match(result.value[0].excerpt, /authenticate/)
})

test("returns bounded native matches and an empty result when nothing matches", async () => {
  const bounded = await exploreNatively({ projectRoot: "/project", query: "function", limit: 1 }, reader)
  const empty = await exploreNatively({ projectRoot: "/project", query: "nonexistent-symbol" }, reader)

  assert.equal(bounded.ok, true)
  assert.equal(bounded.value.length, 1)
  assert.equal(empty.ok, true)
  assert.deepEqual(empty.value, [])
})

test("rejects an invalid native exploration request", async () => {
  const result = await exploreNatively({ projectRoot: "/project", query: "  " }, reader)

  assert.equal(result.ok, false)
  assert.equal(result.error.code, "INVALID_ARGUMENT")
})

test("prefers initialized CodeGraph and falls back when it is unavailable", async () => {
  const codeGraph = {
    detect: async () => ({ ok: true, value: { available: true, version: "1.6.2" } }),
    status: async () => ({ ok: true, value: { initialized: true } }),
    initialize: async () => ({ ok: true, value: { initialized: true, output: "ok" } }),
    explore: async () => ({ ok: true, value: [{ path: "/project/src/authenticate.ts", excerpt: "codegraph result" }] }),
  }
  const preferred = await new CodeIntelligenceService(codeGraph, reader).explore({
    projectRoot: "/project",
    query: "authenticate",
  })
  const unavailable = await new CodeIntelligenceService(undefined, reader).explore({
    projectRoot: "/project",
    query: "authenticate",
  })

  assert.equal(preferred.ok, true)
  assert.equal(preferred.value.source, "codegraph")
  assert.equal(preferred.value.entries[0].excerpt, "codegraph result")
  assert.equal(unavailable.ok, true)
  assert.equal(unavailable.value.source, "native")
  assert.match(unavailable.value.notice, /CodeGraph is not configured/)
})

test("falls back when CodeGraph is detected but not initialized", async () => {
  const codeGraph = {
    detect: async () => ({ ok: true, value: { available: true } }),
    status: async () => ({ ok: true, value: { initialized: false } }),
    initialize: async () => ({ ok: true, value: { initialized: true, output: "ok" } }),
    explore: async () => ({ ok: true, value: [] }),
  }

  const result = await new CodeIntelligenceService(codeGraph, reader).explore({
    projectRoot: "/project",
    query: "authenticate",
  })

  assert.equal(result.value.source, "native")
  assert.match(result.value.notice, /not initialized/)
})
