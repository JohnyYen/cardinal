import {
  APPLICATION_KINDS,
  type ApplicationKind,
} from "../../core/application-control/contracts.ts"
import type { ApplicationControlService } from "../../core/application-control/service.ts"

const OPERATIONS = [
  "discover",
  "launch",
  "connect",
  "observe",
  "navigate",
  "interact",
  "verify",
  "capture-evidence",
  "cleanup",
] as const

export interface ToolSchemaLike {
  optional(): ToolSchemaLike
  describe(text: string): ToolSchemaLike
}

export interface ToolSchemaFactoryLike {
  string(): ToolSchemaLike
  number(): ToolSchemaLike
  enum(values: readonly string[]): ToolSchemaLike
  array(item: ToolSchemaLike): ToolSchemaLike
}

export interface ToolContextLike {
  metadata?(input: { readonly title?: string; readonly metadata?: Readonly<Record<string, unknown>> }): void
}

export type ToolExecutionResultLike =
  | string
  | {
      readonly title?: string
      readonly output: string
      readonly metadata?: Readonly<Record<string, unknown>>
    }

export interface ToolHelperLike {
  (input: {
    readonly description: string
    readonly args: Readonly<Record<string, ToolSchemaLike>>
    execute(args: Record<string, unknown>, context: ToolContextLike): Promise<ToolExecutionResultLike>
  }): unknown
  readonly schema: ToolSchemaFactoryLike
}

export function createApplicationControlTool(service: ApplicationControlService, tool: ToolHelperLike): unknown {
  const schema = tool.schema
  return tool({
    description:
      "Drive and verify CLI/TUI or browser application sessions through CARDINAL Application Control: discover, launch, connect, observe, navigate, interact, verify, capture evidence, and clean up. Browser sessions require a configured Playwright driver; unsupported targets report their limitation.",
    args: {
      operation: schema.enum(OPERATIONS).describe("Application Control operation to perform."),
      kind: schema
        .enum(APPLICATION_KINDS)
        .optional()
        .describe("Target kind for discover or launch. Defaults to cli on launch."),
      sessionId: schema.string().optional().describe("Active session returned by launch or connect."),
      targetId: schema.string().optional().describe("Stable target identifier; defaults to the kind."),
      command: schema.string().optional().describe("Local command or http(s) URL for launch."),
      args: schema.array(schema.string()).optional().describe("Arguments for the launched command."),
      cwd: schema.string().optional().describe("Working directory for a CLI/TUI session."),
      timeoutMs: schema.number().optional().describe("Positive timeout in milliseconds."),
      location: schema.string().optional().describe("http(s) URL for navigate."),
      input: schema.string().optional().describe("Interaction input: plain text or an action JSON object."),
      expected: schema.string().optional().describe("Expected observation fragment for verify."),
    },
    async execute(raw, context) {
      const operation = textArg(raw.operation)
      if (!operation) return invalid("An operation is required.")

      const kind = kindArg(raw.kind)
      if (raw.kind !== undefined && kind === undefined) {
        return invalid(`Unknown application kind '${String(raw.kind)}'.`)
      }

      switch (operation) {
        case "discover":
          return format(await service.discover(kind))

        case "launch": {
          if (raw.timeoutMs !== undefined && numberArg(raw.timeoutMs) === undefined) {
            return invalid("timeoutMs must be a positive integer.")
          }
          if (raw.args !== undefined && stringListArg(raw.args) === undefined) {
            return invalid("args must be a list of strings.")
          }
          const command = textArg(raw.command)
          const list = stringListArg(raw.args)
          const cwd = textArg(raw.cwd)
          const timeoutMs = numberArg(raw.timeoutMs)
          const targetKind = kind ?? "cli"
          const targetId = textArg(raw.targetId) ?? targetKind
          return format(
            await service.launch({
              target: { id: targetId, kind: targetKind, label: targetId },
              ...(command ? { command } : {}),
              ...(list ? { args: list } : {}),
              ...(cwd ? { cwd } : {}),
              ...(timeoutMs ? { timeoutMs } : {}),
            }),
          )
        }

        case "connect": {
          const sessionId = textArg(raw.sessionId)
          if (!sessionId) return invalid("A sessionId is required.")
          return format(await service.connect(sessionId))
        }

        case "observe": {
          const sessionId = textArg(raw.sessionId)
          if (!sessionId) return invalid("A sessionId is required.")
          return format(await service.observe(sessionId))
        }

        case "navigate": {
          const sessionId = textArg(raw.sessionId)
          if (!sessionId) return invalid("A sessionId is required.")
          const location = textArg(raw.location)
          if (!location) return invalid("A location is required.")
          return format(await service.navigate(sessionId, location))
        }

        case "interact": {
          const sessionId = textArg(raw.sessionId)
          if (!sessionId) return invalid("A sessionId is required.")
          const input = textArg(raw.input)
          if (!input) return invalid("An input is required.")
          return format(await service.interact(sessionId, input))
        }

        case "verify": {
          const sessionId = textArg(raw.sessionId)
          if (!sessionId) return invalid("A sessionId is required.")
          const expected = textArg(raw.expected)
          if (!expected) return invalid("An expected observation is required.")
          return format(await service.verify(sessionId, expected))
        }

        case "capture-evidence": {
          const sessionId = textArg(raw.sessionId)
          if (!sessionId) return invalid("A sessionId is required.")
          const evidence = await service.captureEvidence(sessionId)
          if (!evidence.ok) return format(evidence)
          const value = evidence.value
          if (value.kind !== "screenshot") return format({ ok: true, value })
          const summary = {
            id: value.id,
            sessionId: value.sessionId,
            targetId: value.targetId,
            kind: value.kind,
            mimeType: value.mimeType,
            capturedAt: value.capturedAt,
            bytes: value.content.length,
          }
          context.metadata?.({ title: `Application evidence ${value.id}` })
          return {
            title: `Application evidence ${value.id}`,
            output: JSON.stringify(summary),
            metadata: { evidence: value },
          }
        }

        case "cleanup": {
          const sessionId = textArg(raw.sessionId)
          if (!sessionId) return invalid("A sessionId is required.")
          return format(await service.cleanup(sessionId))
        }

        default:
          return invalid(`Unsupported operation '${operation}'.`)
      }
    },
  })
}

function format(result: unknown): string {
  return JSON.stringify(result)
}

function invalid(message: string): string {
  return format({ ok: false, error: { code: "INVALID_ARGUMENT", message } })
}

function textArg(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined
}

function numberArg(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined
}

function stringListArg(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : undefined
}

function kindArg(value: unknown): ApplicationKind | undefined {
  return typeof value === "string" && (APPLICATION_KINDS as readonly string[]).includes(value)
    ? (value as ApplicationKind)
    : undefined
}
