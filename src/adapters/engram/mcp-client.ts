import { spawn } from "node:child_process"

export interface McpContentPart {
  readonly type: string
  readonly text?: string
  readonly [key: string]: unknown
}

export interface McpToolResult {
  readonly content: readonly McpContentPart[]
  readonly isError?: boolean
  readonly [key: string]: unknown
}

export interface McpToolClient {
  callTool(name: string, args: Readonly<Record<string, unknown>>): Promise<McpToolResult>
}

export interface EngramMcpClientOptions {
  readonly command?: string
  readonly args?: readonly string[]
  readonly cwd?: string
  readonly timeoutMs?: number
  readonly env?: Readonly<Record<string, string>>
}

export class EngramMcpClient implements McpToolClient {
  private readonly command: string
  private readonly args: readonly string[]
  private readonly cwd?: string
  private readonly timeoutMs: number
  private readonly env?: Readonly<Record<string, string>>

  constructor(options: EngramMcpClientOptions = {}) {
    this.command = options.command ?? "engram"
    this.args = options.args ?? Object.freeze(["mcp", "--tools=agent"])
    this.cwd = options.cwd
    this.timeoutMs = options.timeoutMs ?? 15000
    this.env = options.env
  }

  callTool(name: string, args: Readonly<Record<string, unknown>>): Promise<McpToolResult> {
    if (typeof name !== "string" || !name.trim()) return Promise.reject(new Error("An MCP tool name is required."))
    if (!args || typeof args !== "object" || Array.isArray(args)) {
      return Promise.reject(new Error("MCP tool arguments must be an object."))
    }

    return new Promise((resolve, reject) => {
      const child = spawn(this.command, [...this.args], {
        cwd: this.cwd,
        env: { ...process.env, ...(this.env ?? {}) },
        stdio: ["pipe", "pipe", "pipe"],
      })
      let buffer = ""
      let stderr = ""
      let settled = false
      const timer = setTimeout(
        () => finish(new Error(`Engram MCP call '${name}' timed out after ${this.timeoutMs}ms.`)),
        this.timeoutMs,
      )

      const finish = (error?: Error, result?: McpToolResult) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        child.stdin.destroy()
        child.kill("SIGTERM")
        if (error) reject(error)
        else resolve(result as McpToolResult)
      }

      const write = (message: unknown): boolean => {
        try {
          child.stdin.write(`${JSON.stringify(message)}\n`)
          return true
        } catch (error) {
          finish(error instanceof Error ? error : new Error(String(error)))
          return false
        }
      }

      child.on("error", (error) => finish(error))
      child.on("exit", (code, signal) => {
        if (settled) return
        finish(
          new Error(
            `Engram MCP process exited before replying (code=${code}, signal=${signal}). ${stderr}`.trim(),
          ),
        )
      })
      child.stdin.on("error", () => undefined)
      child.stderr.on("data", (chunk) => {
        stderr = `${stderr}${String(chunk)}`.slice(-2000)
      })

      child.stdout.on("data", (chunk) => {
        buffer += String(chunk)
        for (;;) {
          const newline = buffer.indexOf("\n")
          if (newline < 0) break
          const line = buffer.slice(0, newline).trim()
          buffer = buffer.slice(newline + 1)
          if (!line) continue

          let message: any
          try {
            message = JSON.parse(line)
          } catch {
            continue
          }

          if (message.id === 1) {
            if (message.error) {
              finish(new Error(`Engram MCP initialization failed: ${JSON.stringify(message.error)}`))
              return
            }
            if (!write({ jsonrpc: "2.0", method: "notifications/initialized" })) return
            write({
              jsonrpc: "2.0",
              id: 2,
              method: "tools/call",
              params: { name, arguments: args },
            })
            continue
          }

          if (message.id === 2) {
            if (message.error) {
              finish(new Error(`Engram MCP tool '${name}' failed: ${JSON.stringify(message.error)}`))
              return
            }
            const result = message.result
            if (!result || !Array.isArray(result.content)) {
              finish(new Error(`Engram MCP tool '${name}' returned no content.`))
              return
            }
            finish(undefined, {
              ...result,
              content: Object.freeze(result.content.filter(isContentPart)),
            })
          }
        }
      })

      write({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "cardinal", version: "0.1.0" },
        },
      })
    })
  }
}

function isContentPart(value: unknown): value is McpContentPart {
  return typeof value === "object" && value !== null && "type" in value && typeof (value as { type?: unknown }).type === "string"
}
