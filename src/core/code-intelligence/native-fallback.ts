import {
  codeIntelligenceFailure,
  codeIntelligenceSuccess,
  type CodeExplorationEntry,
  type CodeExplorationRequest,
  type CodeIntelligenceResult,
  type NativeCodeReaderPort,
} from "./contracts.ts"

export async function exploreNatively(
  request: CodeExplorationRequest,
  reader: NativeCodeReaderPort,
): Promise<CodeIntelligenceResult<readonly CodeExplorationEntry[]>> {
  const valid = validateCodeExplorationRequest(request)
  if (!valid.ok) return valid

  const { projectRoot, query, limit, maxFiles } = valid.value
  const tokens = [...new Set(query.toLowerCase().split(/\s+/).filter(Boolean))]
  const files = (await reader.listFiles(projectRoot)).slice(0, maxFiles)
  const matches: { readonly score: number; readonly entry: CodeExplorationEntry }[] = []

  for (const file of files) {
    let content: string
    try {
      content = await reader.readFile(file)
    } catch {
      continue
    }
    const lowerContent = content.toLowerCase()
    const lowerPath = file.toLowerCase()
    let score = 0
    let line: number | undefined
    let excerpt: string | undefined

    for (const token of tokens) {
      if (lowerPath.includes(token)) score += 1
      const contentIndex = lowerContent.indexOf(token)
      if (contentIndex < 0) continue
      score += 2
      if (line === undefined) {
        line = content.slice(0, contentIndex).split("\n").length
        excerpt = lineExcerpt(content, line)
      }
    }

    if (score === 0) continue
    matches.push({
      score,
      entry: Object.freeze({
        path: file,
        ...(line === undefined ? {} : { line }),
        excerpt: excerpt ?? firstLine(content),
      }),
    })
  }

  const entries = matches
    .sort((left, right) => right.score - left.score || left.entry.path.localeCompare(right.entry.path))
    .slice(0, limit)
    .map((match) => match.entry)

  return codeIntelligenceSuccess(Object.freeze(entries))
}

export function validateCodeExplorationRequest(
  request: CodeExplorationRequest,
): CodeIntelligenceResult<Required<Pick<CodeExplorationRequest, "projectRoot" | "query" | "maxFiles" | "limit">>> {
  if (!request || typeof request.projectRoot !== "string" || !request.projectRoot.trim()) {
    return codeIntelligenceFailure("INVALID_ARGUMENT", "A project root is required.")
  }
  if (typeof request.query !== "string" || !request.query.trim()) {
    return codeIntelligenceFailure("INVALID_ARGUMENT", "An exploration query is required.")
  }
  if (request.limit !== undefined && (!Number.isSafeInteger(request.limit) || request.limit < 1)) {
    return codeIntelligenceFailure("INVALID_ARGUMENT", "The result limit must be a positive integer.")
  }
  if (request.maxFiles !== undefined && (!Number.isSafeInteger(request.maxFiles) || request.maxFiles < 1)) {
    return codeIntelligenceFailure("INVALID_ARGUMENT", "The file limit must be a positive integer.")
  }
  return codeIntelligenceSuccess(
    Object.freeze({
      projectRoot: request.projectRoot,
      query: request.query,
      maxFiles: request.maxFiles ?? 200,
      limit: request.limit ?? 20,
    }),
  )
}

function lineExcerpt(content: string, line: number): string {
  return (content.split(/\r?\n/)[line - 1] ?? "").trim().slice(0, 240)
}

function firstLine(content: string): string {
  return (content.split(/\r?\n/).find((line) => line.trim()) ?? "").trim().slice(0, 240)
}
