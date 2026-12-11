import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { GitCliIntegration } from "../../src/adapters/git/git-integration.ts"

function git(root, ...args) {
  return execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim()
}

async function withRepository(t) {
  const root = await mkdtemp(path.join(tmpdir(), "cardinal-git-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  git(root, "init", "-b", "main")
  git(root, "config", "user.email", "test@example.invalid")
  git(root, "config", "user.name", "Test User")
  await writeFile(path.join(root, "README.md"), "baseline\n")
  git(root, "add", "README.md")
  git(root, "commit", "-m", "baseline")
  return root
}

test("verifies that a commit is integrated into the target branch", async (t) => {
  const root = await withRepository(t)
  git(root, "checkout", "-b", "feature")
  await writeFile(path.join(root, "change.txt"), "change\n")
  git(root, "add", "change.txt")
  git(root, "commit", "-m", "feature change")
  const featureCommit = git(root, "rev-parse", "HEAD")
  git(root, "checkout", "main")

  const adapter = new GitCliIntegration()
  const notIntegrated = await adapter.verify({
    repositoryRoot: root,
    specId: "demo-change",
    targetBranch: "main",
    strategy: "merge",
    commitRefs: [featureCommit],
  })

  git(root, "merge", "--no-ff", "feature", "-m", "merge feature")
  const integrated = await adapter.verify({
    repositoryRoot: root,
    specId: "demo-change",
    targetBranch: "main",
    strategy: "merge",
    commitRefs: [featureCommit],
  })

  assert.equal(notIntegrated.success, false)
  assert.equal(notIntegrated.error.code, "GIT_VERIFICATION_FAILED")
  assert.equal(integrated.success, true)
  assert.equal(integrated.data.targetBranch, "main")
  assert.equal(integrated.data.targetHead, git(root, "rev-parse", "main"))
  assert.deepEqual(integrated.data.integratedCommits, [featureCommit])
})

test("rejects missing commit references and unknown target branches", async (t) => {
  const root = await withRepository(t)
  const adapter = new GitCliIntegration()

  const missing = await adapter.verify({
    repositoryRoot: root,
    specId: "demo-change",
    targetBranch: "main",
    strategy: "squash",
    commitRefs: ["0000000"],
  })
  const branch = await adapter.verify({
    repositoryRoot: root,
    specId: "demo-change",
    targetBranch: "does-not-exist",
    strategy: "squash",
    commitRefs: [git(root, "rev-parse", "HEAD")],
  })

  assert.equal(missing.success, false)
  assert.equal(missing.error.code, "GIT_VERIFICATION_FAILED")
  assert.equal(branch.success, false)
  assert.equal(branch.error.code, "GIT_VERIFICATION_FAILED")
})
