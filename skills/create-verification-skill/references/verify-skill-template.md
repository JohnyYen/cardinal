# Generated Verification Skill Template

Write the generated Skill to the project's existing agent Skill directory as `verify-<app>/SKILL.md`. Keep every section; delete a section only when the application makes it impossible, and state why.

```markdown
---
name: verify-<app>
description: "Trigger: verify <app>, run <app>, prove behavior in <app>. Launch, drive, and evidence <app> through one control entrypoint."
---

# Verify <App>

## Launch

- Command: `<exact command>`
- Working directory: `<path>`
- Environment: `<env file or variables, seeded data, test user>`
- Readiness: `<how to know it is up - port, health endpoint, log line>`
- Stop: `<how to terminate cleanly>`

## Doctor

Preflight checks, each with a command and its expected output:

| Check | Command | Expected |
| --- | --- | --- |
| Dependencies installed | `<command>` | `<output>` |
| Port free | `<command>` | `<output>` |
| Driver available | `<command>` | `<output>` |
| Seed data present | `<command>` | `<output>` |

Run every check before Launch and Drive; a failed check stops the run. Fail with an actionable message: what is wrong and what to run instead.

## Drive

One row per feature in `feature-map.yaml`:

| Feature | Steps | Expected observation | Evidence |
| --- | --- | --- | --- |
| `<feature-id>` | `<exact commands or selectors>` | `<what must be seen>` | `<artifact>` |

Rules:

- Every step goes through the control entrypoint.
- An expected observation must be able to fail.
- Never mark a feature verified from code inspection alone.
- Route a deterministic failure: ship the smallest reproduction as a regression test, or record it `pending` in `feature-map.yaml` when the test surface cannot express it. The runtime evidence stays the proof.

## Evidence

- Per feature: the artifact that proves it (transcript, screenshot, stored value, before/after metric).
- Save under `<path>` with `<naming convention>`.
- Record commit, command, timestamp, and environment with each artifact.
- Evidence from another commit or another environment is invalid.

## Cleanup

- Stop every process, remove temporary data, and release ports even when a step failed.
- Confirm the evidence survived cleanup.

## Helpers

The control entrypoint ships with this Skill. Its commands:

| Command | Purpose | Output |
| --- | --- | --- |
| `doctor` | Preflight checks | JSON |
| `launch` | Start the app | session ID |
| `drive <feature>` | Exercise one feature | JSON with observation |
| `evidence <feature>` | Capture the artifact | artifact path |
| `cleanup` | Stop and clean | JSON |

Contract: composable commands that each do real work, `--dry-run` on anything destructive, progressive subcommands, errors that say what to do instead, rich `--help`, and machine-readable output.

## Maintenance

Run the project's `maintain-verification-skill` flow on a schedule or after app changes. Never trust evidence from a previous run.
```

## Feature Map Reference

Add to the project-root `feature-map.yaml` only what the run proved:

```yaml
- id: "<feature-id>"
  name: "<user-facing name>"
  summary: "<what the user can do>"
  certainty: "confirmed"
  entrypoints: ["<path or symbol>"]
  flows: ["<how the user reaches it>"]
  verifications: ["verify-<app>#drive:<feature-id>", "<evidence path>"]
```

Keep `pending` for anything not driven live. Validate the map after writing.

## Control Entrypoint Contract

Prefer the `application_control` tool when it is registered. Generate a project CLI only for operations it cannot express (app-specific actions, seeded data, domain commands), and make it agent-friendly:

- A few composable commands, each doing real work.
- `--dry-run` on anything destructive.
- Subcommands that reveal capabilities gradually.
- Errors that say what to do instead.
- Rich `--help`.
- JSON output for machine use, human text by default.
- Exit code 0 only on success.
