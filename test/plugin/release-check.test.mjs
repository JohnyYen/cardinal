import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const projectRoot = fileURLToPath(new URL("../../", import.meta.url))
const releaseCheck = path.join(projectRoot, "scripts", "release-check.mjs")

function run(...args) {
  return spawnSync(process.execPath, [releaseCheck, ...args], { cwd: projectRoot, encoding: "utf8" })
}

test("release check passes for the current package and workflow", () => {
  const result = run()
  assert.equal(result.status, 0, `release check exited with ${result.status}:\n${result.stderr}`)
  assert.match(result.stdout, /Release check passed for opencode-cardinal@/)
})

test("release check rejects a tag that does not match package.json", () => {
  const result = run("v999.999.999")
  assert.equal(result.status, 1)
  assert.match(result.stderr, /release tag v999\.999\.999 does not match package version v/)
})
