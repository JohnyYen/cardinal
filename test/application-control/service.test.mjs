import assert from "node:assert/strict"
import test from "node:test"
import { applicationFailure, applicationSuccess } from "../../src/core/application-control/contracts.ts"
import { ApplicationControlService } from "../../src/core/application-control/service.ts"

const target = { id: "local-cli", kind: "cli", label: "Local CLI" }
const capabilities = ["discover", "launch", "connect", "observe", "interact", "verify", "capture-evidence", "cleanup"]
const session = {
  id: "session-1",
  target,
  capabilities,
  startedAt: "2026-01-01T00:00:00.000Z",
  status: "running",
}

function fakeAdapter(calls, overrides = {}) {
  const adapter = {
    kind: "cli",
    capabilities,
    discover: async () => {
      calls.push("discover")
      return applicationSuccess([target])
    },
    launch: async (request) => {
      calls.push("launch")
      return applicationSuccess({ ...session, target: request.target })
    },
    connect: async () => {
      calls.push("connect")
      return applicationSuccess(session)
    },
    observe: async () => {
      calls.push("observe")
      return applicationSuccess({ sessionId: session.id, output: "ready", running: true, at: session.startedAt })
    },
    interact: async (_id, input) => {
      calls.push(`interact:${input}`)
      return applicationSuccess({ sessionId: session.id, output: input, running: true, at: session.startedAt })
    },
    verify: async (_id, expected) => {
      calls.push(`verify:${expected}`)
      return applicationSuccess({
        expected,
        matched: true,
        observation: { sessionId: session.id, output: expected, running: true, at: session.startedAt },
      })
    },
    captureEvidence: async () => {
      calls.push("capture")
      return applicationSuccess({
        id: "evidence-1",
        sessionId: session.id,
        targetId: target.id,
        kind: "observation",
        content: "ready",
        capturedAt: session.startedAt,
      })
    },
    cleanup: async () => {
      calls.push("cleanup")
      return applicationSuccess(undefined)
    },
  }
  return { ...adapter, ...overrides }
}

test("registers one adapter per kind and discovers targets", async () => {
  const calls = []
  const service = new ApplicationControlService()

  const registered = service.register(fakeAdapter(calls))
  const duplicate = service.register(fakeAdapter(calls))
  const discovered = await service.discover("cli")

  assert.equal(registered.ok, true)
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, "DUPLICATE_ADAPTER")
  assert.deepEqual(discovered, applicationSuccess([target]))
})

test("routes session operations to the owning adapter and removes cleaned sessions", async () => {
  const calls = []
  const service = new ApplicationControlService()
  service.register(fakeAdapter(calls))

  const launched = await service.launch({ target })
  await service.observe("session-1")
  await service.interact("session-1", "ping")
  await service.verify("session-1", "pong")
  await service.captureEvidence("session-1")
  await service.cleanup("session-1")
  const afterCleanup = await service.observe("session-1")

  assert.equal(launched.ok, true)
  assert.deepEqual(calls, [
    "launch",
    "observe",
    "interact:ping",
    "verify:pong",
    "capture",
    "cleanup",
  ])
  assert.equal(afterCleanup.ok, false)
  assert.equal(afterCleanup.error.code, "SESSION_NOT_FOUND")
})

test("keeps other targets discoverable when one optional adapter is unavailable", async () => {
  const calls = []
  const service = new ApplicationControlService()
  service.register(fakeAdapter(calls))
  service.register({
    kind: "browser",
    capabilities: ["discover"],
    discover: async () => applicationFailure("DRIVER_UNAVAILABLE", "No browser driver is configured."),
  })

  const discovered = await service.discover()

  assert.equal(discovered.ok, true)
  assert.deepEqual(discovered.value, [target])
})

test("rejects operations the adapter does not support", async () => {
  const calls = []
  const service = new ApplicationControlService()
  service.register(fakeAdapter(calls, { capabilities: ["discover"] }))

  const launched = await service.launch({ target })
  const navigated = await service.navigate("session-1", "https://example.invalid")

  assert.equal(launched.ok, false)
  assert.equal(launched.error.code, "UNSUPPORTED")
  assert.equal(navigated.ok, false)
  assert.equal(navigated.error.code, "SESSION_NOT_FOUND")
})
