import { fileURLToPath } from "node:url"
import { dirname } from "node:path"
import { createApplicationControlService } from "./adapters/application-control/composition.ts"
import { applyCardinalConfig, type CardinalPluginOptions, type OpenCodeConfig } from "./adapters/opencode/config-adapter.ts"
import { createApplicationControlTool, type ToolHelperLike } from "./adapters/opencode/application-control-tool.ts"

const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const OPENCODE_PLUGIN_SPECIFIER = "@opencode-ai/plugin"

export default async function cardinalPlugin(_input: unknown, options: CardinalPluginOptions = {}) {
  const hooks: Record<string, unknown> = {
    config: async (config: OpenCodeConfig) => {
      applyCardinalConfig(config, packageRoot, options)
    },
  }

  const applicationControl = await createApplicationControlService()
  if (applicationControl.ok) {
    try {
      const { tool } = (await import(OPENCODE_PLUGIN_SPECIFIER)) as { tool: ToolHelperLike }
      hooks.tool = { application_control: createApplicationControlTool(applicationControl.value, tool) }
    } catch {
      // The tool surface is optional: without @opencode-ai/plugin the profile still loads.
    }
  }

  return hooks
}
