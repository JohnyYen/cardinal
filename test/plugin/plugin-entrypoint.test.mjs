import assert from "node:assert/strict"
import path from "node:path"
import test from "node:test"
import cardinalPlugin from "../../index.ts"

test("plugin entrypoint wires the runtime config hook to package assets", async () => {
  const hooks = await cardinalPlugin({}, {})
  const config = {}

  assert.equal(typeof hooks.config, "function")
  await hooks.config(config)

  assert.equal(config.agent.cardinal.mode, "primary")
  assert.ok(config.command.cardinal)
  assert.ok(config.skills.paths.includes(path.resolve("skills")))
  assert.equal(config.mcp, undefined)
})

test("plugin options can pass explicit MCP configuration through the adapter", async () => {
  const mcp = { engram: { type: "local", command: ["engram", "mcp"] } }
  const hooks = await cardinalPlugin({}, { mcp })
  const config = {}

  await hooks.config(config)

  assert.deepEqual(config.mcp.engram, mcp.engram)
})

test("plugin options flow model configuration through the Model Registry", async () => {
  const models = {
    interpretation: { id: "interpreter", providerId: "provider-a" },
    execution: { id: "executor", providerId: "provider-b" },
  }
  const hooks = await cardinalPlugin({}, { models })
  const config = {}

  await hooks.config(config)

  assert.equal(config.agent.cardinal.model, "provider-b/executor")
  assert.equal(config.command.cardinal.model, "provider-a/interpreter")
})
