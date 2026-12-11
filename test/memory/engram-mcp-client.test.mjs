import assert from "node:assert/strict"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { EngramMcpClient } from "../../src/adapters/engram/mcp-client.ts"

const fixture = fileURLToPath(new URL("../../fixtures/fake-engram-mcp.mjs", import.meta.url))

test("performs the MCP handshake and returns a tool result", async () => {
  const client = new EngramMcpClient({
    command: process.execPath,
    args: [fixture],
    cwd: process.cwd(),
    timeoutMs: 5000,
  })

  const result = await client.callTool("mem_search", { query: "auth", project: "project-a" })

  assert.deepEqual(JSON.parse(result.content[0].text), {
    tool: "mem_search",
    arguments: { query: "auth", project: "project-a" },
  })
})

test("rejects an unavailable MCP command instead of hanging", async () => {
  const client = new EngramMcpClient({
    command: "cardinal-engram-command-that-does-not-exist",
    timeoutMs: 2000,
  })

  await assert.rejects(client.callTool("mem_search", { query: "auth" }), /ENOENT|not found|spawn/i)
})

test("rejects when the MCP process exits before replying", async () => {
  const client = new EngramMcpClient({
    command: process.execPath,
    args: ["-e", "process.exit(1)"],
    timeoutMs: 2000,
  })

  await assert.rejects(client.callTool("mem_search", { query: "auth" }), /exited before replying|EPIPE|closed/i)
})
