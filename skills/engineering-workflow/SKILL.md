---
name: engineering-workflow
description: "Trigger: software engineering, implementation, technical design, code review. Guide the CARDINAL Engineering Profile from research and spec to implementation, tests, and conditional deployment."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# CARDINAL Engineering Workflow

## Activation Contract

Use this Skill when the user asks CARDINAL to investigate, design, specify, plan, implement, review, verify, or deliver a software change. It covers the complete flow from research and spec to implementation, tests, and conditional deployment. Select only the phases and supporting capabilities that fit the request; do not activate every Skill by default.

## Hard Rules

- Understand the user's outcome and inspect current behavior before proposing or changing project code.
- Keep requirements, design, implementation, execution state, and durable memory distinct.
- Make success claims only from observed tests, commands, or runtime evidence; state what remains unverified.
- Preserve the user's control over scope, irreversible changes, global configuration, and external services.
- Do not push, publish, or contact remote services without explicit authorization for the destination and operation. Deployment, release, and publication follow the same rule.
- Keep the spec, the execution state, and the delivered code distinct; a spec update is not an implementation and a passing check is not a deployment.
- Do not claim Spec Manager, Feature Map, durable execution persistence, or application-control support exists until its implementation phase is complete.

## Decision Gates

| Situation | Action |
| --- | --- |
| Problem or acceptance criteria are materially unclear | Ask one focused question before changing code. |
| Engram or CodeGraph is unavailable | Continue with native project tools when safe; report the missing capability when relevant. |
| A requested operation would modify global or project state | Keep the user-directed scope and use the explicit command or approval path. |
| Deployment or release is requested without a named destination | Ask which environment, or stop at verified local changes. |
| The request is small and the full flow would add ceremony | Use only the phases that change the outcome and state which ones were skipped. |

## Execution Steps

1. Establish the problem, current behavior, constraints, and expected result.
2. Research: inspect relevant code and project conventions; query documentation, memory, and code intelligence only when they are available and useful.
3. Specify: for non-trivial work, write or update the spec before changing code - requirements, acceptance criteria, design decisions, contracts, risks, and traceability. Use the Spec Manager when it is available; otherwise keep the spec as a project document, separate from execution state.
4. Plan: split the design into verifiable delivery units with dependencies, completion criteria, and the checks that will prove each one.
5. Implement the smallest coherent change, keeping traceability to the spec.
6. Verify: follow the repository's test discipline (TDD is adaptive); run the configured checks; exercise each observable behavior through its public entry point; review functionality, runtime behavior when possible, and maintainability.
7. Deliver, only when asked: deploy, release, or publish only after the user names the destination and authorizes the operation; verify the deployed result and report evidence and rollback.
8. Report exact results, limitations, and any follow-up decision; route durable learnings through `encode-learning` and propose Skill or principle improvements without changing global rules automatically.

## Output Contract

Return the implemented outcome, the evidence that supports it, any unavailable checks, and any remaining scope that is intentionally deferred. Never report an unrun integration, remote installation, or deployment as verified. For a deployment, include the destination, the post-deploy verification, and the rollback path.

## References

- `../encode-learning/SKILL.md` - routes durable learnings to the hardest enforceable destination.
- `../../CARDINAL-PRD-v1.1.md` — CARDINAL product requirements and Engineering Profile scope.
