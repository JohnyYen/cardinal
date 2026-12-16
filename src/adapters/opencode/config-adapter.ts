import path from "node:path"
import type {
  RuntimeAgentRegistration,
  RuntimeCommandRegistration,
  RuntimeRegistrationPort,
  RuntimeSkillSource,
} from "../../core/ports/runtime-registration.ts"
import { engineeringProfile } from "../../core/profile/registry.ts"
import { engineeringInstructions } from "../../profiles/engineering-prompt.ts"

type OpenCodeRecord = Record<string, unknown>

export interface OpenCodeConfig {
  agent?: OpenCodeRecord
  command?: OpenCodeRecord
  skills?: string[] | { paths?: string[]; urls?: string[]; [key: string]: unknown }
  mcp?: OpenCodeRecord
  [key: string]: unknown
}

export interface CardinalPluginOptions {
  readonly mcp?: Readonly<Record<string, unknown>>
}

export class OpenCodeConfigAdapter implements RuntimeRegistrationPort {
  private readonly config: OpenCodeConfig
  private readonly packageRoot: string

  constructor(config: OpenCodeConfig, packageRoot: string) {
    this.config = config
    this.packageRoot = packageRoot
  }

  registerAgent(agent: RuntimeAgentRegistration): void {
    const agents = asRecord(this.config.agent)
    if (!Object.hasOwn(agents, agent.id)) {
      agents[agent.id] = {
        description: agent.description,
        mode: "primary",
        prompt: agent.instructions,
      }
    }
    this.config.agent = agents
  }

  registerCommand(command: RuntimeCommandRegistration): void {
    const commands = asRecord(this.config.command)
    if (!Object.hasOwn(commands, command.id)) {
      commands[command.id] = {
        description: command.description,
        template: command.template,
        ...(command.agentId ? { agent: command.agentId } : {}),
      }
    }
    this.config.command = commands
  }

  registerSkillSource(source: RuntimeSkillSource): void {
    const location = path.resolve(this.packageRoot, source.location)
    const skills = this.config.skills

    if (Array.isArray(skills)) {
      if (!skills.includes(location)) this.config.skills = [...skills, location]
      return
    }

    const skillConfig = asRecord(skills)
    const paths = Array.isArray(skillConfig.paths) ? skillConfig.paths.filter(isString) : []
    if (!paths.includes(location)) paths.push(location)
    this.config.skills = { ...skillConfig, paths }
  }

  registerOptionalMcp(options: CardinalPluginOptions["mcp"]): void {
    if (!options || !isRecord(options)) return

    const mcp = asRecord(this.config.mcp)
    const nestedServers = isRecord(mcp.servers) ? { ...mcp.servers } : undefined
    let changed = false

    for (const [name, server] of Object.entries(options)) {
      const existsDirectly = Object.hasOwn(mcp, name)
      const existsInServers = nestedServers ? Object.hasOwn(nestedServers, name) : false
      if (existsDirectly || existsInServers || !isRecord(server)) continue

      if (nestedServers) nestedServers[name] = server
      else mcp[name] = server
      changed = true
    }

    if (changed) {
      if (nestedServers) mcp.servers = nestedServers
      this.config.mcp = mcp
    }
  }
}

const commands: readonly RuntimeCommandRegistration[] = Object.freeze([
  {
    id: "cardinal",
    description: "Route a software-engineering request through CARDINAL.",
    template: "$ARGUMENTS",
    agentId: "cardinal",
  },
  {
    id: "cardinal-init",
    description: "Inspect CARDINAL readiness in the current project without writing files.",
    template: [
      "Inspect the current project and report whether CARDINAL project initialization is ready.",
      "Check for the project-root `specs/` lifecycle directories and `feature-map.yaml` only as read-only observations.",
      "Do not create or modify files; project initialization remains read-only in this phase.",
      "Spec Manager and Feature Map operations are implemented and exposed as `/cardinal-spec` and `/cardinal-feature-map`.",
      "Do not initialize CodeGraph automatically; treat it as optional.",
      "Additional user focus: $ARGUMENTS",
    ].join("\n"),
    agentId: "cardinal",
  },
  {
    id: "cardinal-status",
    description: "Report CARDINAL profile and project readiness using observed evidence.",
    template: [
      "Report the selected CARDINAL Engineering Profile and available project capabilities.",
      "Distinguish configured MCP servers from servers you have actually verified as reachable.",
      "Do not infer project state from another project or write files.",
      "Additional user focus: $ARGUMENTS",
    ].join("\n"),
    agentId: "cardinal",
  },
  {
    id: "cardinal-spec",
    description: "Inspect or advance CARDINAL specs through the Spec Manager contract.",
    template: [
      "Use CARDINAL Spec Manager operations only within the project-root `specs/` lifecycle structure.",
      "Supported actions: list, get, validate, create, and transition.",
      "Never skip lifecycle states or mark a spec integrated without verified Git integration evidence.",
      "Do not write to global configuration, Engram, CodeGraph, or another project.",
      "User request: $ARGUMENTS",
    ].join("\n"),
    agentId: "cardinal",
  },
  {
    id: "cardinal-feature-map",
    description: "Maintain the CARDINAL functional index in feature-map.yaml.",
    template: [
      "Use the project-root `feature-map.yaml` as a compact functional index of the product.",
      "Supported operations: create, query, update, and validate.",
      "Keep certainty explicit as confirmed, inferred, or pending, and preserve references to components, entrypoints, rules, flows, and verifications.",
      "Do not duplicate source documentation or require CodeGraph; use it only when available.",
      "User request: $ARGUMENTS",
    ].join("\n"),
    agentId: "cardinal",
  },
  {
    id: "cardinal-codegraph",
    description: "Detect, query, or explicitly initialize CodeGraph for structural code intelligence.",
    template: [
      "Use CodeGraph only when it is available; never make it a requirement for CARDINAL.",
      "Supported operations: detect availability, read project status, initialize/index on explicit request, explore/query symbols, and fall back to native project tools.",
      "Do not initialize this project automatically, start MCP servers during plugin load, or hardcode machine-specific paths.",
      "Prefer the configured CodeGraph MCP tools when present; otherwise use the `codegraph` CLI if available.",
      "User request: $ARGUMENTS",
    ].join("\n"),
    agentId: "cardinal",
  },
  {
    id: "cardinal-app",
    description: "Observe, drive, verify, and evidence a CLI/TUI or browser application session.",
    template: [
      "Use Application Control only through adapters that are actually available.",
      "Prefer the `application_control` tool when it is registered; otherwise use only adapters you can actually reach.",
      "Supported capabilities vary by target: discover, launch, connect, observe, navigate, interact, verify, capture evidence, and cleanup.",
      "CLI/TUI sessions must be bounded, timed out, evidenced, and cleaned up; UI/Browser requires a configured browser driver.",
      "Desktop and Mobile adapters are not implemented. Feature Map identifies functionality; Application Control verifies it.",
      "Do not open external services or pages without explicit user intent.",
      "User request: $ARGUMENTS",
    ].join("\n"),
    agentId: "cardinal",
  },
])

const cardinalAgent: RuntimeAgentRegistration = Object.freeze({
  id: "cardinal",
  description: `${engineeringProfile.name} Profile orchestrator for software-engineering work.`,
  instructions: engineeringInstructions,
})

export function applyCardinalConfig(
  config: OpenCodeConfig,
  packageRoot: string,
  options: CardinalPluginOptions = {},
): OpenCodeConfig {
  const adapter = new OpenCodeConfigAdapter(config, packageRoot)
  adapter.registerAgent(cardinalAgent)
  for (const command of commands) adapter.registerCommand(command)
  adapter.registerSkillSource({ id: "engineering-workflow", location: "skills" })
  adapter.registerOptionalMcp(options.mcp)
  return config
}

function asRecord(value: unknown): OpenCodeRecord {
  return isRecord(value) ? { ...value } : {}
}

function isRecord(value: unknown): value is OpenCodeRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === "string"
}
