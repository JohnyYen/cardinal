import assert from "node:assert/strict"
import path from "node:path"
import test from "node:test"
import { applyCardinalConfig } from "../../src/adapters/opencode/config-adapter.ts"

test("registers the selectable agent, commands, and package Skills globally", () => {
  const config = {
    default_agent: "build",
    agent: { build: { description: "Existing build agent" } },
    command: { deploy: { template: "deploy" } },
    skills: { paths: ["/existing/skills"], urls: ["https://example.invalid/skills"] },
  }

  const result = applyCardinalConfig(config, "/package/cardinal")

  assert.equal(result, config)
  assert.equal(config.default_agent, "build")
  assert.equal(config.agent.build.description, "Existing build agent")
  assert.equal(config.agent.cardinal.mode, "primary")
  assert.match(config.agent.cardinal.prompt, /Engineering Profile/)
  assert.equal(config.command.deploy.template, "deploy")
  assert.equal(config.command.cardinal.agent, "cardinal")
  assert.equal(config.command["cardinal-init"].agent, "cardinal")
  assert.equal(config.command["cardinal-status"].agent, "cardinal")
  assert.equal(config.command["cardinal-spec"].agent, "cardinal")
  assert.equal(config.command["cardinal-feature-map"].agent, "cardinal")
  assert.equal(config.command["cardinal-codegraph"].agent, "cardinal")
  assert.equal(config.command["cardinal-app"].agent, "cardinal")
  assert.deepEqual(config.skills.paths, ["/existing/skills", path.resolve("/package/cardinal/skills")])
  assert.deepEqual(config.skills.urls, ["https://example.invalid/skills"])
})

test("supports array Skills config and does not duplicate the package path", () => {
  const skillsPath = path.resolve("/package/cardinal/skills")
  const config = { skills: [skillsPath, "/other/skills"] }

  applyCardinalConfig(config, "/package/cardinal")

  assert.deepEqual(config.skills, [skillsPath, "/other/skills"])
})

test("preserves existing user agent and command definitions", () => {
  const config = {
    agent: { cardinal: { description: "User-owned agent", prompt: "Keep me" } },
    command: { cardinal: { template: "User-owned command" } },
  }

  applyCardinalConfig(config, "/package/cardinal")

  assert.equal(config.agent.cardinal.prompt, "Keep me")
  assert.equal(config.command.cardinal.template, "User-owned command")
  assert.ok(config.command["cardinal-init"])
})

test("adds only explicitly configured MCP servers and preserves existing definitions", () => {
  const existingEngram = { type: "local", command: ["engram", "mcp", "--tools=agent"] }
  const existingCodeGraph = { type: "local", command: ["codegraph", "serve", "--mcp"] }
  const config = {
    mcp: {
      engram: existingEngram,
      servers: { codegraph: existingCodeGraph },
    },
  }
  const options = {
    mcp: {
      engram: { type: "local", command: ["do-not-replace"] },
      codegraph: { type: "local", command: ["do-not-replace"] },
      optionalMemory: { type: "local", command: ["optional-memory"] },
    },
  }

  applyCardinalConfig(config, "/package/cardinal", options)

  assert.equal(config.mcp.engram, existingEngram)
  assert.equal(config.mcp.servers.codegraph, existingCodeGraph)
  assert.deepEqual(config.mcp.servers.optionalMemory, options.mcp.optionalMemory)
})

test("does not create MCP configuration without explicit plugin options", () => {
  const config = {}

  applyCardinalConfig(config, "/package/cardinal")

  assert.equal(config.mcp, undefined)
})

test("cardinal-init initializes idempotently and keeps CodeGraph optional", () => {
  const config = {}

  applyCardinalConfig(config, "/package/cardinal")

  const template = config.command["cardinal-init"].template
  assert.match(template, /current project/)
  assert.match(template, /specs\/01-new/)
  assert.match(template, /specs\/02-specifying/)
  assert.match(template, /specs\/03-in-progress/)
  assert.match(template, /specs\/04-integrated/)
  assert.match(template, /feature-map\.yaml/)
  assert.match(template, /Never overwrite an existing file or directory/)
  assert.match(template, /only inside the project root/)
  assert.match(template, /Do not initialize CodeGraph automatically/)
  assert.doesNotMatch(template, /read-only/)
  assert.equal(config.mcp, undefined)
})

test("applies resolved model needs to the cardinal agent and /cardinal command", () => {
  const config = {}
  const options = {
    models: {
      interpretation: { id: "interpreter", providerId: "provider-a" },
      execution: { id: "executor", providerId: "provider-b", capabilities: ["code-generation"] },
    },
  }

  applyCardinalConfig(config, "/package/cardinal", options)

  assert.equal(config.agent.cardinal.model, "provider-b/executor")
  assert.equal(config.command.cardinal.model, "provider-a/interpreter")
  assert.match(config.command["cardinal-status"].template, /interpretation=provider-a\/interpreter/)
  assert.match(config.command["cardinal-status"].template, /execution=provider-b\/executor/)
})

test("leaves model fields unset when no model configuration is supplied", () => {
  const config = {}

  applyCardinalConfig(config, "/package/cardinal")

  assert.equal(config.agent.cardinal.model, undefined)
  assert.equal(config.command.cardinal.model, undefined)
  assert.match(config.command["cardinal-status"].template, /No models are configured/)
})

test("preserves explicit OpenCode model settings over plugin model options", () => {
  const config = {
    agent: { cardinal: { model: "user/agent-model" } },
    command: { cardinal: { template: "User-owned command", model: "user/command-model" } },
  }

  applyCardinalConfig(config, "/package/cardinal", {
    models: {
      interpretation: { id: "interpreter", providerId: "provider-a" },
      execution: { id: "executor", providerId: "provider-b" },
    },
  })

  assert.equal(config.agent.cardinal.model, "user/agent-model")
  assert.equal(config.command.cardinal.model, "user/command-model")
})

test("keeps the registered /cardinal command and agent fields when model selection applies", () => {
  const baseline = applyCardinalConfig({}, "/package/cardinal")
  const config = {}

  applyCardinalConfig(config, "/package/cardinal", {
    models: {
      interpretation: { id: "interpreter", providerId: "provider-a" },
      execution: { id: "executor", providerId: "provider-b" },
    },
  })

  assert.equal(config.command.cardinal.template, "$ARGUMENTS")
  assert.equal(config.command.cardinal.description, baseline.command.cardinal.description)
  assert.equal(config.command.cardinal.agent, "cardinal")
  assert.equal(config.command.cardinal.model, "provider-a/interpreter")
  assert.deepEqual(config.command.cardinal, { ...baseline.command.cardinal, model: "provider-a/interpreter" })

  assert.equal(config.agent.cardinal.mode, "primary")
  assert.equal(config.agent.cardinal.prompt, baseline.agent.cardinal.prompt)
  assert.equal(config.agent.cardinal.model, "provider-b/executor")
  assert.deepEqual(config.agent.cardinal, { ...baseline.agent.cardinal, model: "provider-b/executor" })
})

test("adds a model to a user-owned /cardinal command without replacing its fields", () => {
  const config = { command: { cardinal: { template: "User-owned command", description: "Mine" } } }

  applyCardinalConfig(config, "/package/cardinal", {
    models: { interpretation: { id: "interpreter", providerId: "provider-a" } },
  })

  assert.equal(config.command.cardinal.template, "User-owned command")
  assert.equal(config.command.cardinal.description, "Mine")
  assert.equal(config.command.cardinal.model, "provider-a/interpreter")
})

test("adds a model to a user-owned cardinal agent without replacing its fields", () => {
  const config = { agent: { cardinal: { description: "User-owned agent", prompt: "Keep me" } } }

  applyCardinalConfig(config, "/package/cardinal", {
    models: { execution: { id: "executor", providerId: "provider-b" } },
  })

  assert.equal(config.agent.cardinal.description, "User-owned agent")
  assert.equal(config.agent.cardinal.prompt, "Keep me")
  assert.equal(config.agent.cardinal.model, "provider-b/executor")
})

test("reports unresolved model configuration in /cardinal-status without applying it", () => {
  const config = {}

  applyCardinalConfig(config, "/package/cardinal", {
    models: { interpretation: { id: "same", providerId: "a" }, execution: { id: "same", providerId: "b" } },
  })

  assert.equal(config.agent.cardinal.model, undefined)
  assert.equal(config.command.cardinal.model, undefined)
  assert.match(config.command["cardinal-status"].template, /unresolved/)
  assert.match(config.command["cardinal-status"].template, /conflicting providers/)
})
