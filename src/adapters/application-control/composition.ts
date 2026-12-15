import {
  applicationFailure,
  applicationSuccess,
  type ApplicationControlResult,
} from "../../core/application-control/contracts.ts"
import { ApplicationControlService } from "../../core/application-control/service.ts"
import { BrowserApplicationControl } from "./browser-control.ts"
import { CliApplicationControl } from "./cli-control.ts"
import {
  createPlaywrightBrowserDriver,
  type PlaywrightDriverOptions,
  type PlaywrightLoader,
} from "./playwright-driver.ts"

export interface ApplicationControlCompositionOptions {
  readonly playwright?: PlaywrightDriverOptions
  readonly loadPlaywright?: PlaywrightLoader
}

export async function createApplicationControlService(
  options: ApplicationControlCompositionOptions = {},
): Promise<ApplicationControlResult<ApplicationControlService>> {
  const service = new ApplicationControlService()

  const cli = service.register(new CliApplicationControl())
  if (!cli.ok) return applicationFailure(cli.error.code, cli.error.message)

  const driver = await createPlaywrightBrowserDriver(options.playwright ?? {}, options.loadPlaywright)
  const browser = service.register(new BrowserApplicationControl(driver.ok ? driver.value : undefined))
  if (!browser.ok) return applicationFailure(browser.error.code, browser.error.message)

  return applicationSuccess(service)
}
