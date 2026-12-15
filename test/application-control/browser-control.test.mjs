import assert from "node:assert/strict"
import test from "node:test"
import { applicationSuccess } from "../../src/core/application-control/contracts.ts"
import { BrowserApplicationControl } from "../../src/adapters/application-control/browser-control.ts"

const target = { id: "browser-page", kind: "browser", label: "Browser page" }

test("reports browser-driver unavailability without throwing", async () => {
  const adapter = new BrowserApplicationControl()

  const discovered = await adapter.discover()
  const launched = await adapter.launch({ target })

  assert.equal(discovered.ok, false)
  assert.equal(discovered.error.code, "DRIVER_UNAVAILABLE")
  assert.equal(launched.ok, false)
  assert.equal(launched.error.code, "DRIVER_UNAVAILABLE")
})

test("delegates browser operations to an injected driver and captures evidence", async () => {
  const calls = []
  let currentText = "Welcome"
  let currentUrl = "https://example.invalid"
  const driver = {
    discover: async () => applicationSuccess([target]),
    launch: async (request) => {
      calls.push(["launch", request.target.id])
      return applicationSuccess({ sessionId: "driver-1" })
    },
    observe: async (sessionId) => {
      calls.push(["observe", sessionId])
      return applicationSuccess({ text: currentText, url: currentUrl })
    },
    navigate: async (sessionId, location) => {
      calls.push(["navigate", sessionId, location])
      currentText = "Navigated"
      currentUrl = location
      return applicationSuccess({ url: location, text: currentText })
    },
    interact: async (sessionId, input) => {
      calls.push(["interact", sessionId, input])
      currentText = `typed:${input}`
      return applicationSuccess({ text: currentText })
    },
    screenshot: async (sessionId) => {
      calls.push(["screenshot", sessionId])
      return applicationSuccess({ mimeType: "image/png", data: "iVBORw0KGgo=" })
    },
    close: async (sessionId) => {
      calls.push(["close", sessionId])
      return applicationSuccess(undefined)
    },
  }
  const adapter = new BrowserApplicationControl(driver)

  const discovered = await adapter.discover()
  const launched = await adapter.launch({ target })
  const sessionId = launched.value.id
  const connected = await adapter.connect(sessionId)
  const observed = await adapter.observe(sessionId)
  const navigated = await adapter.navigate(sessionId, "https://example.invalid/next")
  const interacted = await adapter.interact(sessionId, "hello")
  const verified = await adapter.verify(sessionId, "typed:hello")
  const evidence = await adapter.captureEvidence(sessionId)
  await adapter.cleanup(sessionId)
  const afterCleanup = await adapter.observe(sessionId)

  assert.equal(discovered.value[0].id, target.id)
  assert.equal(connected.value.id, sessionId)
  assert.equal(observed.value.output, "https://example.invalid\n\nWelcome")
  assert.equal(navigated.value.output, "https://example.invalid/next\n\nNavigated")
  assert.equal(interacted.value.output, "typed:hello")
  assert.equal(verified.value.matched, true)
  assert.equal(evidence.value.kind, "screenshot")
  assert.equal(evidence.value.mimeType, "image/png")
  assert.equal(afterCleanup.ok, false)
  assert.equal(afterCleanup.error.code, "SESSION_NOT_FOUND")
  assert.deepEqual(calls, [
    ["launch", target.id],
    ["observe", "driver-1"],
    ["navigate", "driver-1", "https://example.invalid/next"],
    ["interact", "driver-1", "hello"],
    ["observe", "driver-1"],
    ["screenshot", "driver-1"],
    ["close", "driver-1"],
  ])
})
