import { fileURLToPath } from "node:url"
import { dirname } from "node:path"
import { applyCardinalConfig, type CardinalPluginOptions, type OpenCodeConfig } from "./adapters/opencode/config-adapter.ts"

const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)))

export default async function cardinalPlugin(_input: unknown, options: CardinalPluginOptions = {}) {
  return {
    config: async (config: OpenCodeConfig) => {
      applyCardinalConfig(config, packageRoot, options)
    },
  }
}
