// Deterministic stand-in for a live model runner in eval tests.
// Reads one JSON payload on stdin and writes an artifact on stdout.
import { readFileSync } from "node:fs"

const payload = JSON.parse(readFileSync(0, "utf8"))
const source = String(payload.source ?? "").trim()
const sentences = source.split(/(?<=[.!?])\s+/).filter(Boolean)

function halve(words) {
  return words.slice(0, Math.max(1, Math.floor(words.length / 2)))
}

let output
if (payload.arm === "with") {
  if (sentences.length > 1) {
    const [first, ...rest] = sentences
    const restWords = rest.join(" ").split(/\s+/).filter(Boolean)
    output = `${first} ${halve(restWords).join(" ")}`
  } else {
    output = halve(source.split(/\s+/).filter(Boolean)).join(" ")
  }
} else {
  output = source
}

process.stdout.write(`${output}\n`)
