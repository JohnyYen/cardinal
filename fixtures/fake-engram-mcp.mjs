let input = ""

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`)
}

function handle(message) {
  if (!message || typeof message !== "object" || !("id" in message)) return

  if (message.method === "initialize") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        protocolVersion: message.params?.protocolVersion ?? "2025-11-25",
        capabilities: { tools: {} },
        serverInfo: { name: "fake-engram-mcp", version: "0.0.1" },
      },
    })
    return
  }

  if (message.method === "tools/list") {
    send({ jsonrpc: "2.0", id: message.id, result: { tools: [] } })
    return
  }

  if (message.method === "tools/call") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        content: [
          {
            type: "text",
            text: JSON.stringify({ tool: message.params?.name, arguments: message.params?.arguments ?? {} }),
          },
        ],
      },
    })
  }
}

process.stdin.setEncoding("utf8")
process.stdin.on("data", (chunk) => {
  input += chunk
  for (;;) {
    const newline = input.indexOf("\n")
    if (newline < 0) break
    const line = input.slice(0, newline)
    input = input.slice(newline + 1)
    if (!line.trim()) continue
    try {
      handle(JSON.parse(line))
    } catch (error) {
      process.stderr.write(`Invalid JSON-RPC input: ${String(error)}\n`)
    }
  }
})
