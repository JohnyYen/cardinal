import assert from "node:assert/strict"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { NativeCodeReader } from "../../src/adapters/fs/native-code-reader.ts"

test("lists project files while skipping dependency and VCS directories", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "cardinal-native-reader-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(path.join(root, "src"), { recursive: true })
  await mkdir(path.join(root, "node_modules", "package"), { recursive: true })
  await mkdir(path.join(root, ".git"), { recursive: true })
  await writeFile(path.join(root, "src", "auth.ts"), "export const authenticate = () => true\n")
  await writeFile(path.join(root, "node_modules", "package", "index.js"), "ignored\n")
  await writeFile(path.join(root, ".git", "config"), "ignored\n")

  const reader = new NativeCodeReader()
  const files = await reader.listFiles(root)

  assert.deepEqual(files, [path.join(root, "src", "auth.ts")])
  assert.match(await reader.readFile(files[0]), /authenticate/)
  assert.equal(await reader.readFile(path.join(root, "missing.ts")), "")
})
