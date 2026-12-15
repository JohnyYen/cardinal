import assert from "node:assert/strict"
import test from "node:test"
import { applicationSuccess } from "../../src/core/application-control/contracts.ts"
import { ApplicationControlService } from "../../src/core/application-control/service.ts"
import { createApplicationControlTool } from "../../src/adapters/opencode/application-control-tool.ts"

function createFakeTool() {
  const schema = () => {
    const value = {
      optional: () => value,
      describe: () => value,
    }
    return value
  }
  const tool = (definition) => definition
  tool.schema = {
    string: schema,
    number: schema,
    array: () => schema(),
    enum: () => schema(),
  }
  return tool
}

function fakeAdapter(overrides = {}) {
  const calls = []
  const requests = []
  const target = { id: "local-cli", kind: "cli", label: "Local CLI" }
  const capabilities = [
    "discover",
    "launch",
    "connect",
    "observe",
    "navigate",
    "interact",
    "verify",
    "capture-evidence",
    "cleanup",
  ]
  const session = {
    id: "session-1",
    target,
    capabilities,
    startedAt: "2026-01-01T00:00:00.000Z",
    status: "running",
  }
  const adapter = {
    kind: "cli",
    capabilities,
    discover: async () => {
      calls.push("discover")
      return applicationSuccess([target])
    },
    launch: async (request) => {
      calls.push("launch")
      requests.push(request)
      return applicationSuccess({ ...session, target: request.target })
    },
    connect: async () => applicationSuccess(session),
    observe: async () =>
      applicationSuccess({ sessionId: session.id, output: "ready", running: true, at: session.startedAt }),
    navigate: async (_id, location) =>
      applicationSuccess({
        sessionId: session.id,
        output: `at:${location}`,
        running: true,
        at: session.startedAt,
      }),
    interact: async (_id, input) =>
      applicationSuccess({
        sessionId: session.id,
        output: `echo:${input}`,
        running: true,
        at: session.startedAt,
      }),
    verify: async (_id, expected) =>
      applicationSuccess({
        expected,
        matched: true,
        observation: { sessionId: session.id, output: expected, running: true, at: session.startedAt },
      }),
    captureEvidence: async () =>
      applicationSuccess({
        id: "evidence-1",
        sessionId: session.id,
        targetId: target.id,
        kind: "observation",
        content: "ready",
        capturedAt: session.startedAt,
      }),
    cleanup: async () => applicationSuccess(undefined),
  }
  return { adapter: { ...adapter, ...overrides }, calls, requests, target }
}

function createTool(adapter) {
  const service = new ApplicationControlService()
  service.register(adapter)
  return createApplicationControlTool(service, createFakeTool())
}

test("exposes the application control arguments and discovers targets", async () => {
  const { adapter } = fakeAdapter()
  const definition = createTool(adapter)

  assert.ok(definition.args.operation)
  assert.ok(definition.args.sessionId)
  assert.ok(definition.args.location)

  const discovered = JSON.parse(await definition.execute({ operation: "discover", kind: "cli" }, {}))
  assert.equal(discovered.ok, true)
  assert.equal(discovered.value[0].id, "local-cli")
})

test("routes session operations and validates required arguments", async () => {
  const { adapter, requests } = fakeAdapter()
  const definition = createTool(adapter)

  const launched = JSON.parse(
    await definition.execute(
      { operation: "launch", kind: "cli", command: "node", args: ["-v"], cwd: "/tmp", timeoutMs: 500 },
      {},
    ),
  )
  assert.equal(launched.ok, true)
  assert.equal(launched.value.id, "session-1")
  assert.equal(requests[0].target.kind, "cli")
  assert.deepEqual(requests[0].args, ["-v"])
  assert.equal(requests[0].cwd, "/tmp")
  assert.equal(requests[0].timeoutMs, 500)

  const observed = JSON.parse(await definition.execute({ operation: "observe", sessionId: "session-1" }, {}))
  assert.equal(observed.value.output, "ready")

  const navigated = JSON.parse(
    await definition.execute({ operation: "navigate", sessionId: "session-1", location: "http://localhost:3000" }, {}),
  )
  assert.equal(navigated.value.output, "at:http://localhost:3000")

  const missing = JSON.parse(await definition.execute({ operation: "interact" }, {}))
  assert.equal(missing.error.code, "INVALID_ARGUMENT")

  const unknown = JSON.parse(await definition.execute({ operation: "explode" }, {}))
  assert.equal(unknown.error.code, "INVALID_ARGUMENT")

  const badKind = JSON.parse(await definition.execute({ operation: "discover", kind: "smart-fridge" }, {}))
  assert.equal(badKind.error.code, "INVALID_ARGUMENT")

  const badTimeout = JSON.parse(await definition.execute({ operation: "launch", timeoutMs: -1 }, {}))
  assert.equal(badTimeout.error.code, "INVALID_ARGUMENT")

  const unrouted = JSON.parse(await definition.execute({ operation: "observe", sessionId: "missing" }, {}))
  assert.equal(unrouted.error.code, "SESSION_NOT_FOUND")
})

test("returns text evidence in full", async () => {
  const { adapter } = fakeAdapter()
  const definition = createTool(adapter)

  const launched = JSON.parse(await definition.execute({ operation: "launch" }, {}))
  assert.equal(launched.ok, true)

  const parsed = JSON.parse(
    await definition.execute({ operation: "capture-evidence", sessionId: launched.value.id }, {}),
  )
  assert.equal(parsed.ok, true)
  assert.equal(parsed.value.kind, "observation")
  assert.equal(parsed.value.content, "ready")
})

test("summarizes screenshot evidence and keeps the content in metadata", async () => {
  const { adapter } = fakeAdapter({
    captureEvidence: async () =>
      applicationSuccess({
        id: "evidence-2",
        sessionId: "session-1",
        targetId: "local-cli",
        kind: "screenshot",
        content: "iVBORw0KGgo=",
        mimeType: "image/png",
        capturedAt: "2026-01-01T00:00:00.000Z",
      }),
  })
  const definition = createTool(adapter)
  const metadata = []

  const launched = JSON.parse(await definition.execute({ operation: "launch" }, {}))
  const evidence = await definition.execute(
    { operation: "capture-evidence", sessionId: launched.value.id },
    { metadata: (input) => metadata.push(input) },
  )

  assert.equal(typeof evidence, "object")
  const summary = JSON.parse(evidence.output)
  assert.equal(summary.kind, "screenshot")
  assert.equal(summary.mimeType, "image/png")
  assert.equal(summary.bytes, "iVBORw0KGgo=".length)
  assert.equal(evidence.metadata.evidence.content, "iVBORw0KGgo=")
  assert.equal(metadata[0].title, "Application evidence evidence-2")
})
