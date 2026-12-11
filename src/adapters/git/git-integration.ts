import { execFile } from "node:child_process"
import { promisify } from "node:util"
import {
  specFailure,
  specSuccess,
  type GitIntegrationEvidence,
  type GitIntegrationPort,
  type GitIntegrationRequest,
  type SpecResult,
} from "../../core/spec/contracts.ts"

const execFileAsync = promisify(execFile)
const SAFE_GIT_REF = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,200}$/

export class GitCliIntegration implements GitIntegrationPort {
  async verify(request: GitIntegrationRequest): Promise<SpecResult<GitIntegrationEvidence>> {
    if (
      !request ||
      typeof request.repositoryRoot !== "string" ||
      !request.repositoryRoot.trim() ||
      !SAFE_GIT_REF.test(request.targetBranch ?? "") ||
      !Array.isArray(request.commitRefs) ||
      request.commitRefs.length === 0 ||
      request.commitRefs.some((ref) => !SAFE_GIT_REF.test(ref)) ||
      (request.strategy !== "merge" && request.strategy !== "squash")
    ) {
      return specFailure("GIT_VERIFICATION_FAILED", "A repository, safe target branch, strategy, and commit references are required.")
    }

    const target = await this.git(request.repositoryRoot, [
      "rev-parse",
      "--verify",
      "--quiet",
      `${request.targetBranch}^{commit}`,
    ])
    if (!target.success) {
      return specFailure("GIT_VERIFICATION_FAILED", `Target branch '${request.targetBranch}' could not be resolved.`)
    }

    const integratedCommits: string[] = []
    for (const reference of request.commitRefs) {
      const resolved = await this.git(request.repositoryRoot, ["rev-parse", "--verify", "--quiet", `${reference}^{commit}`])
      if (!resolved.success) {
        return specFailure("GIT_VERIFICATION_FAILED", `Commit '${reference}' could not be resolved.`)
      }

      const ancestor = await this.git(request.repositoryRoot, [
        "merge-base",
        "--is-ancestor",
        resolved.data,
        target.data,
      ])
      if (!ancestor.success) {
        return specFailure(
          "GIT_VERIFICATION_FAILED",
          `Commit '${reference}' is not integrated into target branch '${request.targetBranch}'.`,
        )
      }
      integratedCommits.push(resolved.data)
    }

    return specSuccess(
      Object.freeze({
        specId: request.specId,
        targetBranch: request.targetBranch,
        targetHead: target.data,
        integratedCommits: Object.freeze(integratedCommits),
        strategy: request.strategy,
        verifiedAt: new Date().toISOString(),
      }),
    )
  }

  private async git(repositoryRoot: string, args: readonly string[]): Promise<SpecResult<string>> {
    try {
      const { stdout } = await execFileAsync("git", ["-C", repositoryRoot, ...args])
      return specSuccess(String(stdout).trim())
    } catch (error) {
      return specFailure("GIT_VERIFICATION_FAILED", error instanceof Error ? error.message : String(error))
    }
  }
}
