# Application Control Session Recipes

## Tool shape

Call `application_control` with an `operation` plus only the fields it needs: `kind`, `sessionId`, `targetId`, `command`, `args`, `cwd`, `timeoutMs`, `location`, `input`, `expected`.

## CLI/TUI

```json
{ "operation": "launch", "kind": "cli", "command": "node", "args": ["src/cli.ts", "list"], "cwd": "/project", "timeoutMs": 5000 }
```

- `interact` writes `input` plus a newline to stdin.
- `observe` returns accumulated stdout/stderr, running state, and exit code when the process ended.
- `verify` matches a fragment of the accumulated output.
- `capture-evidence` returns the transcript in full.
- A bounded process is killed when `timeoutMs` elapses; the timeout is recorded in the output.
- Always `cleanup`, including when a step fails.

## Browser

```json
{ "operation": "launch", "kind": "browser", "command": "http://localhost:3000" }
```

- `command` and `location` must be http(s) URLs.
- `observe` returns `Title | URL` followed by the page text.
- `capture-evidence` returns a PNG summary; the base64 image stays in metadata, never paste it into the reply.

## Action matrix for `interact`

| Action | Fields | Effect |
| --- | --- | --- |
| `click` | `selector` | Clicks the element. |
| `fill` | `selector`, `text` | Sets the value directly. |
| `type` | `selector`, `text` | Sends keystrokes, triggering key handlers. |
| `press` | `selector`, `key` | Focuses the element and presses the key. |
| `select` | `selector`, `value` | Chooses an option. |
| `wait` | `selector` | Waits until the element is visible. |
| plain text | `input` | Types into the focused element. |

Every action accepts `timeoutMs`.

## Session lifecycle

`launch` returns a `sessionId`; reuse it for `connect`, `observe`, `navigate`, `interact`, `verify`, `capture-evidence`, and `cleanup`. Operations on a cleaned session return `SESSION_NOT_FOUND`.

## Errors

| Code | Meaning |
| --- | --- |
| `INVALID_ARGUMENT` | Missing or malformed field, or a non-http(s) URL. |
| `DRIVER_UNAVAILABLE` | No browser driver is configured. |
| `TIMEOUT` | A Playwright operation exceeded its timeout. |
| `COMMAND_FAILED` | The process or driver operation failed. |
| `SESSION_NOT_FOUND` | Unknown or already cleaned session. |
| `UNSUPPORTED` | The adapter does not support the operation. |

## Limits

- Desktop and Mobile adapters are not implemented.
- Browser sessions control one page: no tabs, file upload/download, or network/console inspection.
- CLI sessions use piped stdin/stdout, without terminal emulation.
