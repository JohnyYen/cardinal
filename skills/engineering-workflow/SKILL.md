---
name: engineering-workflow
description: "Trigger: software engineering, implementation, technical design, code review. Guide the CARDINAL Engineering Profile through the software lifecycle."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# CARDINAL Engineering Workflow

## Activation Contract

Use this Skill when the user asks CARDINAL to investigate, design, plan, implement, review, or verify a software change. Select only the phases and supporting capabilities that fit the request; do not activate every Skill by default.

## Hard Rules

- Understand the user's outcome and inspect current behavior before proposing or changing project code.
- Keep requirements, design, implementation, execution state, and durable memory distinct.
- Make success claims only from observed tests, commands, or runtime evidence; state what remains unverified.
- Preserve the user's control over scope, irreversible changes, global configuration, and external services.
- Do not push, publish, or contact remote services without explicit authorization for the destination and operation.
- Do not claim Spec Manager, Feature Map, durable execution persistence, or application-control support exists until its implementation phase is complete.

## Decision Gates

| Situation | Action |
| --- | --- |
| Problem or acceptance criteria are materially unclear | Ask one focused question before changing code. |
| Engram or CodeGraph is unavailable | Continue with native project tools when safe; report the missing capability when relevant. |
| A requested operation would modify global or project state | Keep the user-directed scope and use the explicit command or approval path. |

## Execution Steps

1. Establish the problem, current behavior, constraints, and expected result.
2. Inspect relevant code and project conventions; use code intelligence only when it is available and useful.
3. Break substantial work into requirements, dependencies, and verifiable units before implementation.
4. Follow the repository's existing test discipline; when no runner exists, use the configured local checks and do not install dependencies without authorization.
5. Implement the smallest coherent change and verify each observable behavior through the public entry point.
6. Report exact test results, limitations, and any follow-up decision required.

## Output Contract

Return the implemented outcome, the evidence that supports it, any unavailable checks, and any remaining scope that is intentionally deferred. Never report an unrun integration or remote installation as verified.

## References

- `../../CARDINAL-PRD-v1.1.md` — CARDINAL product requirements and Engineering Profile scope.
