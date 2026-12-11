import { createHash } from "node:crypto"
import {
  memoryFailure,
  memorySuccess,
  type MemoryProviderPort,
  type MemoryQuery,
  type MemoryRecord,
  type MemoryRecordInput,
  type MemoryResult,
} from "../../core/memory/contracts.ts"
import type { McpToolClient, McpToolResult } from "./mcp-client.ts"

export const SPEC_MEMORY_ORG_PREFIX = "cardinal-spec:"

export class EngramMemoryProvider implements MemoryProviderPort {
  private readonly client: McpToolClient

  constructor(client: McpToolClient) {
    this.client = client
  }

  async recall(query: MemoryQuery): Promise<MemoryResult<readonly MemoryRecord[]>> {
    try {
      const result = await this.client.callTool("mem_search", searchArguments(query))
      return normalizeSearch(result, query)
    } catch (error) {
      return memoryFailure("PROVIDER_ERROR", `Engram recall failed: ${message(error)}`)
    }
  }

  async store(record: MemoryRecordInput): Promise<MemoryResult<MemoryRecord>> {
    try {
      const result = await this.client.callTool("mem_save", saveArguments(record))
      return normalizeSave(result, record)
    } catch (error) {
      return memoryFailure("PROVIDER_ERROR", `Engram save failed: ${message(error)}`)
    }
  }
}

function searchArguments(query: MemoryQuery): Record<string, unknown> {
  const args: Record<string, unknown> = {
    query: query.text,
    limit: query.limit ?? 10,
    match_mode: "all",
  }
  if (query.scope === "global") {
    args.scope = "global"
    return args
  }

  args.scope = "project"
  args.project = query.projectId
  if (query.scope === "spec") args.org = specOrg(query.specId)
  return args
}

function saveArguments(record: MemoryRecordInput): Record<string, unknown> {
  const args: Record<string, unknown> = {
    title: record.title,
    content: record.content,
    type: record.type ?? "manual",
  }
  if (record.scope === "global") {
    args.scope = "global"
    return args
  }

  args.scope = "project"
  args.project = record.projectId
  if (record.scope === "spec") args.org = specOrg(record.specId)
  return args
}

function specOrg(specId?: string): string {
  return `${SPEC_MEMORY_ORG_PREFIX}${specId ?? "unknown"}`
}

function normalizeSearch(
  result: McpToolResult,
  query: MemoryQuery,
): MemoryResult<readonly MemoryRecord[]> {
  const text = textOf(result)
  if (result.isError) return memoryFailure("PROVIDER_ERROR", text || "Engram search failed.")

  const parsed = parseJson(text)
  const observations = isRecord(parsed) && Array.isArray(parsed.observations)
    ? parsed.observations
    : isRecord(parsed) && Array.isArray(parsed.results)
      ? parsed.results
      : undefined

  if (!observations) {
    return memorySuccess(
      Object.freeze([
        Object.freeze({
          id: `engram-${hash(text)}`,
          scope: query.scope,
          ...(query.projectId ? { projectId: query.projectId } : {}),
          ...(query.specId ? { specId: query.specId } : {}),
          content: text,
        }),
      ]),
    )
  }

  return memorySuccess(
    Object.freeze(observations.map((observation) => normalizeObservation(observation, query))),
  )
}

function normalizeObservation(value: unknown, query: MemoryQuery): MemoryRecord {
  const item = isRecord(value) ? value : {}
  const content = item.content ?? item.text ?? item.snippet ?? JSON.stringify(value)
  const title = typeof item.title === "string" ? item.title : undefined
  return Object.freeze({
    id: String(item.id ?? item.observation_id ?? item.sync_id ?? `engram-${hash(JSON.stringify(value))}`),
    scope: query.scope,
    ...(query.projectId ? { projectId: query.projectId } : {}),
    ...(query.specId ? { specId: query.specId } : {}),
    ...(title ? { title } : {}),
    content: String(content),
  })
}

function normalizeSave(result: McpToolResult, input: MemoryRecordInput): MemoryResult<MemoryRecord> {
  const text = textOf(result)
  if (result.isError) return memoryFailure("PROVIDER_ERROR", text || "Engram save failed.")

  const parsed = parseJson(text)
  const id =
    isRecord(parsed) && (parsed.id !== undefined || parsed.observation_id !== undefined)
      ? String(parsed.id ?? parsed.observation_id)
      : `engram-${hash(text)}`

  return memorySuccess(
    Object.freeze({
      id,
      scope: input.scope,
      ...(input.projectId ? { projectId: input.projectId } : {}),
      ...(input.specId ? { specId: input.specId } : {}),
      title: input.title,
      content: input.content,
    }),
  )
}

function textOf(result: McpToolResult): string {
  return (result.content ?? [])
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n")
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 16)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
