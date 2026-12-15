import assert from "node:assert/strict"
import test from "node:test"
import { createApplicationControlService } from "../../src/adapters/application-control/composition.ts"

function fakePlaywright() {
  const page = {
    keyboard: { type: async () => {} },
    goto: async () => {},
    url: () => "about:blank",
    title: async () => "",
    innerText: async () => "",
    click: async () => {},
    fill: async () => {},
    press: async () => {},
    selectOption: async () => {},
    waitForSelector: async () => {},
    screenshot: async () => Buffer.from("png"),
    setDefaultTimeout: () => {},
    close: async () => {},
  }
  const context = { newPage: async () => page, close: async () => {} }
  const browser = { newContext: async () => context, close: async () => {} }
  return { chromium: { launch: async () => browser } }
}

test("composes CLI and browser adapters with an available Playwright driver", async () => {
  const composed = await createApplicationControlService({ loadPlaywright: async () => fakePlaywright() })

  assert.equal(composed.ok, true)
  const discovered = await composed.value.discover()
  assert.equal(discovered.ok, true)
  assert.deepEqual(
    discovered.value.map((target) => target.kind).sort(),
    ["browser", "cli"],
  )
})

test("keeps CLI available when Playwright cannot be loaded", async () => {
  const composed = await createApplicationControlService({
    loadPlaywright: async () => {
      throw new Error("Cannot find package 'playwright'")
    },
  })

  assert.equal(composed.ok, true)
  const discovered = await composed.value.discover()
  assert.equal(discovered.ok, true)
  assert.deepEqual(
    discovered.value.map((target) => target.kind),
    ["cli"],
  )

  const browser = await composed.value.discover("browser")
  assert.equal(browser.ok, false)
  assert.equal(browser.error.code, "DRIVER_UNAVAILABLE")
})
