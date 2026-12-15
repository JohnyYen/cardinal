import { randomUUID } from "node:crypto"
import {
  applicationFailure,
  applicationSuccess,
  type ApplicationControlResult,
  type ApplicationLaunchRequest,
  type ApplicationTarget,
  type BrowserDriverPort,
} from "../../core/application-control/contracts.ts"

const DEFAULT_TIMEOUT_MS = 15_000
const PLAYWRIGHT_SPECIFIER = "playwright"

const BROWSER_TARGET: ApplicationTarget = Object.freeze({
  id: "browser-page",
  kind: "browser",
  label: "Playwright browser page",
  description: "A Chromium page driven through Playwright.",
})

export interface PlaywrightKeyboardLike {
  type(text: string): Promise<void>
}

export interface PlaywrightPageLike {
  readonly keyboard: PlaywrightKeyboardLike
  goto(
    url: string,
    options?: { readonly waitUntil?: "load" | "domcontentloaded" | "networkidle"; readonly timeout?: number },
  ): Promise<unknown>
  url(): string
  title(): Promise<string>
  innerText(selector: string, options?: { readonly timeout?: number }): Promise<string>
  click(selector: string, options?: { readonly timeout?: number }): Promise<void>
  fill(selector: string, text: string, options?: { readonly timeout?: number }): Promise<void>
  type(selector: string, text: string, options?: { readonly timeout?: number }): Promise<void>
  press(selector: string, key: string, options?: { readonly timeout?: number }): Promise<void>
  selectOption(selector: string, value: string, options?: { readonly timeout?: number }): Promise<unknown>
  waitForSelector(
    selector: string,
    options?: { readonly timeout?: number; readonly state?: "attached" | "visible" },
  ): Promise<unknown>
  screenshot(options?: { readonly type?: "png" | "jpeg"; readonly fullPage?: boolean }): Promise<Uint8Array>
  setDefaultTimeout(timeout: number): void
  close(): Promise<void>
}

export interface PlaywrightContextLike {
  newPage(): Promise<PlaywrightPageLike>
  close(): Promise<void>
}

export interface PlaywrightBrowserLike {
  newContext(options?: {
    readonly viewport?: { readonly width: number; readonly height: number }
  }): Promise<PlaywrightContextLike>
  close(): Promise<void>
}

export interface PlaywrightModuleLike {
  readonly chromium: {
    launch(options?: { readonly headless?: boolean }): Promise<PlaywrightBrowserLike>
  }
}

export type PlaywrightLoader = () => Promise<PlaywrightModuleLike>

export interface PlaywrightDriverOptions {
  readonly headless?: boolean
  readonly timeoutMs?: number
}

interface PlaywrightSession {
  readonly browser: PlaywrightBrowserLike
  readonly context: PlaywrightContextLike
  readonly page: PlaywrightPageLike
}

interface InteractionCommand {
  readonly action?: string
  readonly selector?: string
  readonly text?: string
  readonly key?: string
  readonly value?: string
  readonly timeoutMs?: number
}

export class PlaywrightBrowserDriver implements BrowserDriverPort {
  private readonly playwright?: PlaywrightModuleLike
  private readonly headless: boolean
  private readonly timeoutMs: number
  private readonly sessions = new Map<string, PlaywrightSession>()

  constructor(playwright: PlaywrightModuleLike, options: PlaywrightDriverOptions = {}) {
    this.playwright = playwright
    this.headless = options.headless ?? true
    this.timeoutMs = isPositiveInteger(options.timeoutMs) ? options.timeoutMs : DEFAULT_TIMEOUT_MS
  }

  async discover(): Promise<ApplicationControlResult<readonly ApplicationTarget[]>> {
    if (!this.available()) return driverUnavailable("discover")
    return applicationSuccess(Object.freeze([BROWSER_TARGET]))
  }

  async launch(request: ApplicationLaunchRequest): Promise<ApplicationControlResult<{ sessionId: string; info?: string }>> {
    if (!request?.target || request.target.kind !== "browser") {
      return applicationFailure("INVALID_ARGUMENT", "A browser launch request with a target is required.")
    }
    const playwright = this.playwright
    if (!playwright?.chromium?.launch) return driverUnavailable("launch")
    if (request.command !== undefined && !isHttpUrl(request.command)) {
      return applicationFailure("INVALID_ARGUMENT", "The browser launch command must be an http(s) URL.")
    }
    if (request.timeoutMs !== undefined && !isPositiveInteger(request.timeoutMs)) {
      return applicationFailure("INVALID_ARGUMENT", "The timeout must be a positive integer.")
    }
    const timeout = request.timeoutMs ?? this.timeoutMs

    let browser: PlaywrightBrowserLike | undefined
    try {
      browser = await playwright.chromium.launch({ headless: this.headless })
      const context = await browser.newContext()
      const page = await context.newPage()
      page.setDefaultTimeout(timeout)
      if (request.command !== undefined) {
        await page.goto(request.command, { waitUntil: "domcontentloaded", timeout })
      }
      const sessionId = `playwright-${randomUUID()}`
      this.sessions.set(sessionId, { browser, context, page })
      return applicationSuccess({ sessionId, info: page.url() })
    } catch (error) {
      if (browser) await browser.close().catch(() => undefined)
      return toFailure("launch", error)
    }
  }

  async observe(sessionId: string): Promise<ApplicationControlResult<{ text: string; url?: string; title?: string }>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    try {
      return applicationSuccess({
        text: await pageText(state.page),
        url: state.page.url(),
        title: await safeTitle(state.page),
      })
    } catch (error) {
      return toFailure("observation", error)
    }
  }

  async navigate(sessionId: string, location: string): Promise<ApplicationControlResult<{ url: string; text: string }>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    if (!isHttpUrl(location)) {
      return applicationFailure("INVALID_ARGUMENT", "Navigation requires an http(s) URL.")
    }
    try {
      await state.page.goto(location, { waitUntil: "domcontentloaded", timeout: this.timeoutMs })
      return applicationSuccess({ url: state.page.url(), text: await pageText(state.page) })
    } catch (error) {
      return toFailure("navigation", error)
    }
  }

  async interact(sessionId: string, input: string): Promise<ApplicationControlResult<{ text: string }>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    if (typeof input !== "string" || !input.trim()) {
      return applicationFailure("INVALID_ARGUMENT", "Interaction input must be a non-empty string.")
    }

    const trimmed = input.trim()
    let command: InteractionCommand | undefined
    if (trimmed.startsWith("{")) {
      try {
        const parsed: unknown = JSON.parse(trimmed)
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return applicationFailure("INVALID_ARGUMENT", "Interaction JSON must be an object.")
        }
        command = parsed as InteractionCommand
      } catch {
        return applicationFailure("INVALID_ARGUMENT", "Interaction JSON is malformed.")
      }
    }

    const timeout = isPositiveInteger(command?.timeoutMs) ? command.timeoutMs : this.timeoutMs

    try {
      if (!command) {
        await state.page.keyboard.type(input)
      } else {
        const selector = command.selector
        if (typeof selector !== "string" || !selector.trim()) {
          return applicationFailure("INVALID_ARGUMENT", `Action '${command.action ?? ""}' requires a selector.`)
        }
        switch (command.action) {
          case "click":
            await state.page.click(selector, { timeout })
            break
          case "fill":
            if (typeof command.text !== "string") {
              return applicationFailure("INVALID_ARGUMENT", "Action 'fill' requires text.")
            }
            await state.page.fill(selector, command.text, { timeout })
            break
          case "type":
            if (typeof command.text !== "string") {
              return applicationFailure("INVALID_ARGUMENT", "Action 'type' requires text.")
            }
            await state.page.type(selector, command.text, { timeout })
            break
          case "press":
            if (typeof command.key !== "string" || !command.key.trim()) {
              return applicationFailure("INVALID_ARGUMENT", "Action 'press' requires a key.")
            }
            await state.page.press(selector, command.key, { timeout })
            break
          case "select":
            if (typeof command.value !== "string") {
              return applicationFailure("INVALID_ARGUMENT", "Action 'select' requires a value.")
            }
            await state.page.selectOption(selector, command.value, { timeout })
            break
          case "wait":
            await state.page.waitForSelector(selector, { state: "visible", timeout })
            break
          default:
            return applicationFailure("INVALID_ARGUMENT", `Unsupported interaction action '${command.action ?? ""}'.`)
        }
      }
      return applicationSuccess({ text: await pageText(state.page) })
    } catch (error) {
      return toFailure("interaction", error)
    }
  }

  async screenshot(sessionId: string): Promise<ApplicationControlResult<{ mimeType: string; data: string }>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    try {
      const image = await state.page.screenshot({ type: "png" })
      return applicationSuccess({ mimeType: "image/png", data: Buffer.from(image).toString("base64") })
    } catch (error) {
      return toFailure("screenshot", error)
    }
  }

  async close(sessionId: string): Promise<ApplicationControlResult<void>> {
    const state = this.sessions.get(sessionId)
    if (!state) return sessionNotFound(sessionId)
    this.sessions.delete(sessionId)

    let failure: unknown
    for (const step of [
      () => state.page.close(),
      () => state.context.close(),
      () => state.browser.close(),
    ]) {
      try {
        await step()
      } catch (error) {
        failure ??= error
      }
    }
    return failure === undefined ? applicationSuccess(undefined) : toFailure("cleanup", failure)
  }

  private available(): boolean {
    return typeof this.playwright?.chromium?.launch === "function"
  }
}

export async function createPlaywrightBrowserDriver(
  options: PlaywrightDriverOptions = {},
  load: PlaywrightLoader = () => import(PLAYWRIGHT_SPECIFIER) as Promise<PlaywrightModuleLike>,
): Promise<ApplicationControlResult<PlaywrightBrowserDriver>> {
  try {
    const playwright = await load()
    if (typeof playwright?.chromium?.launch !== "function") {
      return applicationFailure("DRIVER_UNAVAILABLE", "The loaded Playwright module does not expose chromium.launch.")
    }
    return applicationSuccess(new PlaywrightBrowserDriver(playwright, options))
  } catch (error) {
    return applicationFailure(
      "DRIVER_UNAVAILABLE",
      `Playwright could not be loaded: ${messageOf(error)}. Install it with 'npm install playwright'.`,
    )
  }
}

function isPositiveInteger(value: number | undefined): value is number {
  return value !== undefined && Number.isSafeInteger(value) && value > 0
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

async function pageText(page: PlaywrightPageLike): Promise<string> {
  try {
    return await page.innerText("body")
  } catch {
    return ""
  }
}

async function safeTitle(page: PlaywrightPageLike): Promise<string> {
  try {
    return await page.title()
  } catch {
    return ""
  }
}

function driverUnavailable<T>(operation: string): ApplicationControlResult<T> {
  return applicationFailure("DRIVER_UNAVAILABLE", `Playwright is not available for '${operation}'.`)
}

function sessionNotFound(sessionId: string): ApplicationControlResult<never> {
  return applicationFailure("SESSION_NOT_FOUND", `Session '${sessionId}' is not active.`)
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function toFailure<T>(operation: string, error: unknown): ApplicationControlResult<T> {
  const message = messageOf(error)
  const timedOut = (error instanceof Error && error.name === "TimeoutError") || /timeout/i.test(message)
  return applicationFailure(timedOut ? "TIMEOUT" : "COMMAND_FAILED", `${operation} failed: ${message}`)
}
