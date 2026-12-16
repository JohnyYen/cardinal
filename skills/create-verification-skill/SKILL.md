---
name: create-verification-skill
description: "Trigger: verification skill, runtime verification, prove it in the app, drive the app. Generate a project verification Skill with a control entrypoint and feature map."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Create Verification Skill

## Activation Contract

Use when a project needs a reusable way for agents to run the real application and prove behavior, or when the user asks to create or regenerate a verification Skill. Produce one verification Skill per application, proven end to end before handover.

## Hard Rules

- Interview the repository, not the user: read launch scripts, CI, docs, test harness, environment samples, and the feature map; ask only what the code cannot answer, one question at a time.
- Reuse before you build: an existing harness, dev server, test driver, `application_control` tool, or CLI comes first. Add a thin project CLI only for app-specific operations the generic driver cannot express.
- One control entrypoint per application. Drive steps never call throwaway scripts.
- Every drive step states an expected observation that can pass or fail, and the evidence that proves it.
- Evidence must be an artifact a reviewer can inspect later: record target, command, commit, and timestamp. Never claim a feature verified without an observed result.
- Escalate proven findings to constraints: a deterministic failure or defect observed while driving becomes a regression test, lint rule, or type constraint in the project's suite, with the runtime artifact kept as the proof. Evidence alone does not prevent recurrence.
- Prove the generated Skill once end to end before handover: doctor, launch, drive one feature, capture evidence, cleanup, then confirm the evidence survived cleanup. If the proof fails, do not hand it over.
- Launch only local project commands or explicitly requested targets; never contact external services without user intent. Never embed credentials or secrets in the Skill.
- Do not duplicate the Feature Map: reference it, and add verification references to it.
- Never overwrite an existing `verify-<app>` Skill without diffing it and confirming with the user.

## Decision Gates

| Situation | Action |
| --- | --- |
| No runnable app entrypoint or dev server exists | Stop and report what is missing; do not invent launch steps. |
| `application_control` is unavailable | Use an existing project harness or CLI; if none exists, generate a minimal CLI and say so. |
| A `verify-<app>` Skill already exists | Hand it to `maintain-verification-skill` unless the user explicitly asks to regenerate it; regeneration still diffs and confirms. |
| Two instances must run side by side | Check ports, data directories, and locks; document the isolation. |
| The Feature Map is missing or partial | Create only entries you can prove; mark the rest `pending`. |
| The driver cannot produce the requested evidence | Use the closest supported artifact and state the limitation. |
| The app needs credentials or an external service | Ask for a local fixture; never write secrets into the Skill. |

## Execution Steps

1. Scope the application: name, launch path, user surfaces, existing harness, and available driver.
2. Interview the repository: package scripts, CI, README, environment samples, test utilities, feature map, and open specs.
3. Map features from the user's point of view; classify each as driveable, observable-only, or blocked.
4. Design the control entrypoint: prefer `application_control`; specify every command, its inputs, and its machine-readable output.
5. Write `verify-<app>/SKILL.md` from `references/verify-skill-template.md` with Launch, Doctor, Drive, Evidence, Cleanup, Helpers, and Maintenance.
6. Add verification references to the project-root `feature-map.yaml` and validate it.
7. Prove the Skill end to end once (Doctor before Drive), record the evidence, and fix and repeat until it passes or report the exact blocker.
8. Hand over: what is covered, what is not, and how to maintain it.

## Output Contract

Return the created Skill path, the control entrypoint and its commands, feature coverage (verified / observable-only / blocked), the end-to-end proof with evidence, the feature-map changes and validation result, and every limitation.

## References

- `references/verify-skill-template.md` - skeleton and control-entrypoint contract for the generated Skill.
- `../application-control/SKILL.md` - how agents launch, drive, and evidence a real app.
- `../feature-map/SKILL.md` - the project functional index this Skill feeds.
- `../tdd/SKILL.md` - turning a deterministic failure into a failing regression test.
- `../../CARDINAL-PRD-v1.1.md` - CARDINAL product requirements and Engineering Profile scope.
