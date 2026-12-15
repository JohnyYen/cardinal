import assert from "node:assert/strict"
import test from "node:test"
import { ApplicationControlService } from "../../src/core/application-control/service.ts"
import { BrowserApplicationControl } from "../../src/adapters/application-control/browser-control.ts"
import {
  PlaywrightBrowserDriver,
  createPlaywrightBrowserDriver,
} from "../../src/adapters/application-control/playwright-driver.ts"

const target = { id: "browser-page", kind: "browser", label: "Browser page" }

function createFakePlaywright() {
  const calls = []
  let currentUrl = "about:blank"
  let currentText = "Welcome"
  const page = {
    keyboard: {
      type: async (value) => {
        calls.push(["keyboard.type", value])
        currentText = `typed:${value}`
      },
    },
    goto: async (url, options) => {
      calls.push(["goto", url, options?.waitUntil])
      currentUrl = url
      currentText = `page:${url}`
    },
    url: () => currentUrl,
    title: async () => "Fake page",
    innerText: async (selector) => {
      calls.push(["innerText", selector])
      return currentText
    },
    click: async (selector) => {
      calls.push(["click", selector])
      currentText = `clicked:${selector}`
    },
    fill: async (selector, value) => {
      calls.push(["fill", selector, value])
      currentText = `filled:${value}`
    },
    type: async (selector, value) => {
      calls.push(["type", selector, value])
      currentText = `typed:${value}`
    },
    press: async (selector, key) => {
      calls.push(["press", selector, key])
    },
    selectOption: async (selector, value) => {
      calls.push(["selectOption", selector, value])
    },
    waitForSelector: async (selector, options) => {
      calls.push(["waitForSelector", selector, options?.state])
    },
    screenshot: async (options) => {
      calls.push(["screenshot", options?.type])
      return Buffer.from("fake-png")
    },
    setDefaultTimeout: (ms) => {
      calls.push(["setDefaultTimeout", ms])
    },
    close: async () => {
      calls.push(["page.close"])
    },
  }
  const context = {
    newPage: async () => page,
    close: async () => {
      calls.push(["context.close"])
    },
  }
  const browser = {
    newContext: async () => context,
    close: async () => {
      calls.push(["browser.close"])
    },
  }
  const playwright = {
    chromium: {
      launch: async (options) => {
        calls.push(["launch", options?.headless])
        return browser
      },
    },
  }
  return { playwright, calls }
}

test("drives a Playwright page through the browser driver port", async () => {
  const fake = createFakePlaywright()
  const driver = new PlaywrightBrowserDriver(fake.playwright, { timeoutMs: 5000 })

  const discovered = await driver.discover()
  assert.equal(discovered.ok, true)
  assert.equal(discovered.value[0].kind, "browser")

  const launched = await driver.launch({ target, command: "http://localhost:3000" })
  assert.equal(launched.ok, true)
  const sessionId = launched.value.sessionId
  assert.ok(fake.calls.some(([name, url]) => name === "goto" && url === "http://localhost:3000"))

  const observed = await driver.observe(sessionId)
  assert.equal(observed.ok, true)
  assert.equal(observed.value.url, "http://localhost:3000")
  assert.equal(observed.value.title, "Fake page")
  assert.equal(observed.value.text, "page:http://localhost:3000")

  const navigated = await driver.navigate(sessionId, "https://example.invalid/next")
  assert.equal(navigated.ok, true)
  assert.equal(navigated.value.url, "https://example.invalid/next")
  assert.equal(navigated.value.text, "page:https://example.invalid/next")

  const rejected = await driver.navigate(sessionId, "ftp://example.invalid")
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, "INVALID_ARGUMENT")

  const clicked = await driver.interact(sessionId, JSON.stringify({ action: "click", selector: "#submit" }))
  assert.equal(clicked.ok, true)
  assert.ok(fake.calls.some(([name, selector]) => name === "click" && selector === "#submit"))

  const filled = await driver.interact(sessionId, JSON.stringify({ action: "fill", selector: "#q", text: "hola" }))
  assert.equal(filled.ok, true)
  assert.equal(filled.value.text, "filled:hola")

  const typedInto = await driver.interact(sessionId, JSON.stringify({ action: "type", selector: "#q", text: "mundo" }))
  assert.equal(typedInto.ok, true)
  assert.equal(typedInto.value.text, "typed:mundo")
  assert.ok(fake.calls.some(([name, selector, value]) => name === "type" && selector === "#q" && value === "mundo"))

  const typed = await driver.interact(sessionId, "texto libre")
  assert.equal(typed.ok, true)
  assert.ok(fake.calls.some(([name, value]) => name === "keyboard.type" && value === "texto libre"))

  const malformed = await driver.interact(sessionId, "{")
  assert.equal(malformed.ok, false)
  assert.equal(malformed.error.code, "INVALID_ARGUMENT")

  const unknown = await driver.interact(sessionId, JSON.stringify({ action: "explode", selector: "#x" }))
  assert.equal(unknown.ok, false)
  assert.equal(unknown.error.code, "INVALID_ARGUMENT")

  const evidence = await driver.screenshot(sessionId)
  assert.equal(evidence.ok, true)
  assert.equal(evidence.value.mimeType, "image/png")
  assert.equal(Buffer.from(evidence.value.data, "base64").toString(), "fake-png")

  const closed = await driver.close(sessionId)
  assert.equal(closed.ok, true)
  assert.ok(fake.calls.some(([name]) => name === "browser.close"))

  const after = await driver.observe(sessionId)
  assert.equal(after.ok, false)
  assert.equal(after.error.code, "SESSION_NOT_FOUND")
})

test("routes browser sessions through ApplicationControlService", async () => {
  const fake = createFakePlaywright()
  const service = new ApplicationControlService()
  const registered = service.register(new BrowserApplicationControl(new PlaywrightBrowserDriver(fake.playwright)))
  assert.equal(registered.ok, true)

  const launched = await service.launch({ target })
  assert.equal(launched.ok, true)
  const sessionId = launched.value.id

  const navigated = await service.navigate(sessionId, "http://localhost:5173")
  assert.equal(navigated.ok, true)

  const verified = await service.verify(sessionId, "page:http://localhost:5173")
  assert.equal(verified.ok, true)
  assert.equal(verified.value.matched, true)

  const evidence = await service.captureEvidence(sessionId)
  assert.equal(evidence.ok, true)
  assert.equal(evidence.value.kind, "screenshot")

  await service.cleanup(sessionId)
  const after = await service.observe(sessionId)
  assert.equal(after.ok, false)
  assert.equal(after.error.code, "SESSION_NOT_FOUND")
})

test("rejects a launch command that is not an http(s) URL", async () => {
  const fake = createFakePlaywright()
  const driver = new PlaywrightBrowserDriver(fake.playwright)

  const launched = await driver.launch({ target, command: "file:///etc/passwd" })

  assert.equal(launched.ok, false)
  assert.equal(launched.error.code, "INVALID_ARGUMENT")
})

test("reports Playwright unavailability when the module cannot be loaded", async () => {
  const created = await createPlaywrightBrowserDriver({}, async () => {
    throw new Error("Cannot find package 'playwright'")
  })

  assert.equal(created.ok, false)
  assert.equal(created.error.code, "DRIVER_UNAVAILABLE")
  assert.match(created.error.message, /playwright/i)
})

test("builds a driver from an injected Playwright loader", async () => {
  const fake = createFakePlaywright()
  const created = await createPlaywrightBrowserDriver({ headless: false }, async () => fake.playwright)
  assert.equal(created.ok, true)

  const launched = await created.value.launch({ target })
  assert.equal(launched.ok, true)
  assert.ok(fake.calls.some(([name, headless]) => name === "launch" && headless === false))
})
