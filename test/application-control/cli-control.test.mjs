import assert from "node:assert/strict"
import test from "node:test"
import { CliApplicationControl } from "../../src/adapters/application-control/cli-control.ts"

async function waitFor(check, timeoutMs = 3000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const result = await check()
    if (result) return result
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error("condition was not observed before timeout")
}

test("launches, interacts with, verifies, evidences, and cleans up a local process", async () => {
  const adapter = new CliApplicationControl()
  const discovered = await adapter.discover()
  const launched = await adapter.launch({
    target: discovered.value[0],
    command: process.execPath,
    args: ["-e", "process.stdin.on('data', (data) => process.stdout.write('echo:' + data))"],
    timeoutMs: 5000,
  })
  assert.equal(launched.ok, true)
  const sessionId = launched.value.id

  await adapter.interact(sessionId, "hola")
  const observed = await waitFor(async () => {
    const result = await adapter.observe(sessionId)
    return result.ok && result.value.output.includes("echo:hola") ? result.value : undefined
  })
  const verified = await adapter.verify(sessionId, "echo:hola")
  const evidence = await adapter.captureEvidence(sessionId)
  await adapter.cleanup(sessionId)
  const afterCleanup = await adapter.observe(sessionId)

  assert.match(observed.output, /echo:hola/)
  assert.equal(verified.ok, true)
  assert.equal(verified.value.matched, true)
  assert.equal(evidence.ok, true)
  assert.match(evidence.value.content, /echo:hola/)
  assert.equal(afterCleanup.ok, false)
  assert.equal(afterCleanup.error.code, "SESSION_NOT_FOUND")
})

test("observes natural process completion with its exit code", async () => {
  const adapter = new CliApplicationControl()
  const launched = await adapter.launch({
    target: { id: "one-shot", kind: "cli", label: "One-shot process" },
    command: process.execPath,
    args: ["-e", "console.log('finished')"],
  })
  const observed = await waitFor(async () => {
    const result = await adapter.observe(launched.value.id)
    return result.ok && !result.value.running ? result.value : undefined
  })

  assert.match(observed.output, /finished/)
  assert.equal(observed.exitCode, 0)
})

test("reports a bounded timeout and a missing executable as observable failures", async () => {
  const adapter = new CliApplicationControl()
  const timed = await adapter.launch({
    target: { id: "timeout", kind: "cli", label: "Timeout process" },
    command: process.execPath,
    args: ["-e", "setInterval(() => {}, 1000)"],
    timeoutMs: 100,
  })
  const missing = await adapter.launch({
    target: { id: "missing", kind: "cli", label: "Missing process" },
    command: "cardinal-command-that-does-not-exist",
  })

  const timeoutObservation = await waitFor(async () => {
    const result = await adapter.observe(timed.value.id)
    return result.ok && !result.value.running && result.value.output.includes("timeout") ? result.value : undefined
  })
  const missingObservation = await waitFor(async () => {
    const result = await adapter.observe(missing.value.id)
    return result.ok && !result.value.running && result.value.output.includes("process error") ? result.value : undefined
  })

  assert.match(timeoutObservation.output, /\[timeout after 100ms\]/)
  assert.match(missingObservation.output, /\[process error\]/)
})
