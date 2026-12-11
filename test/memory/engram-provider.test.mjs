import assert from "node:assert/strict"
import test from "node:test"
import { EngramMemoryProvider } from "../../src/adapters/engram/memory-provider.ts"

const textResult = (value) => ({ content: [{ type: "text", text: JSON.stringify(value) }] })

function fakeClient(response) {
  const calls = []
  return {
    calls,
    callTool: async (name, args) => {
      calls.push({ name, args })
      return typeof response === "function" ? response(name, args) : response
    },
  }
}

test("maps spec recall to project-scoped Engram search with a spec org", async () => {
  const client = fakeClient(
    textResult({ observations: [{ id: 7, title: "Auth decision", content: "Use JWT for sessions." }] }),
  )
  const provider = new EngramMemoryProvider(client)

  const recalled = await provider.recall({
    scope: "spec",
    projectId: "project-a",
    specId: "spec-1",
    text: "auth",
    limit: 5,
  })

  assert.deepEqual(client.calls[0], {
    name: "mem_search",
    args: {
      query: "auth",
      limit: 5,
      match_mode: "all",
      scope: "project",
      project: "project-a",
      org: "cardinal-spec:spec-1",
    },
  })
  assert.equal(recalled.ok, true)
  assert.deepEqual(
    recalled.value.map((item) => ({ id: item.id, scope: item.scope, projectId: item.projectId, specId: item.specId, title: item.title, content: item.content })),
    [{ id: "7", scope: "spec", projectId: "project-a", specId: "spec-1", title: "Auth decision", content: "Use JWT for sessions." }],
  )
})

test("maps global recall without project or spec filters", async () => {
  const client = fakeClient(textResult({ observations: [] }))
  const provider = new EngramMemoryProvider(client)

  await provider.recall({ scope: "global", text: "privacy" })

  assert.deepEqual(client.calls[0], {
    name: "mem_search",
    args: { query: "privacy", limit: 10, match_mode: "all", scope: "global" },
  })
})

test("maps scoped saves to Engram mem_save", async () => {
  const client = fakeClient(textResult({ id: 42 }))
  const provider = new EngramMemoryProvider(client)

  const saved = await provider.store({
    scope: "spec",
    projectId: "project-a",
    specId: "spec-1",
    title: "Auth decision",
    content: "Use JWT for sessions.",
    type: "decision",
  })

  assert.deepEqual(client.calls[0], {
    name: "mem_save",
    args: {
      title: "Auth decision",
      content: "Use JWT for sessions.",
      type: "decision",
      scope: "project",
      project: "project-a",
      org: "cardinal-spec:spec-1",
    },
  })
  assert.equal(saved.ok, true)
  assert.equal(saved.value.id, "42")
})

test("maps global saves to the global Engram scope", async () => {
  const client = fakeClient(textResult({ id: 43 }))
  const provider = new EngramMemoryProvider(client)

  await provider.store({ scope: "global", title: "Reusable", content: "Prefer explicit contracts." })

  assert.deepEqual(client.calls[0].args, {
    title: "Reusable",
    content: "Prefer explicit contracts.",
    type: "manual",
    scope: "global",
  })
})

test("normalizes MCP errors and malformed text without throwing", async () => {
  const errorClient = fakeClient({ content: [{ type: "text", text: "store unavailable" }], isError: true })
  const errorProvider = new EngramMemoryProvider(errorClient)
  const plainClient = fakeClient({ content: [{ type: "text", text: "plain memory text" }] })
  const plainProvider = new EngramMemoryProvider(plainClient)

  const failed = await errorProvider.recall({ scope: "global", text: "query" })
  const plain = await plainProvider.recall({ scope: "global", text: "query" })

  assert.equal(failed.ok, false)
  assert.equal(failed.error.code, "PROVIDER_ERROR")
  assert.equal(plain.ok, true)
  assert.equal(plain.value[0].content, "plain memory text")
})
