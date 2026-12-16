---
name: learn
description: "Trigger: retrospective, reusable learning, recurring engineering lesson. Propose a verified improvement without changing global rules automatically."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Learn

## Activation Contract

Use after a meaningful engineering task or repeated failure when an experience may improve future work.

## Hard Rules

- Separate verified observations from interpretation and speculation.
- Keep project-specific lessons scoped to their project unless evidence supports broader reuse.
- Route every durable lesson through `encode-learning` instead of leaving it as prose.
- Propose changes to global Skills or principles; never promote them automatically.

## Decision Gates

| Lesson | Route |
| --- | --- |
| Verified lesson | `encode-learning` - it picks the hardest enforceable destination. |
| Context for future sessions that cannot be enforced | Engram memory at the narrowest scope, through `encode-learning`. |
| Repeated across independent contexts | Propose a general Skill or principle update with evidence. |
| Would change global rules or configuration | Present the proposal for approval; never promote automatically. |

## Execution Steps

1. Review outcomes, failures, workarounds, and verification evidence.
2. Identify one reusable lesson and the condition where it applies.
3. Check whether an existing Skill, guard, or memory already covers it.
4. Hand the lesson to `encode-learning` for classification and routing.
5. Present any global promotion as a minimal proposal with its evidence.

## Output Contract

Return the learning, scope, supporting evidence, the destination chosen by `encode-learning`, and any approval needed.

## References

- `../encode-learning/SKILL.md` - routes a verified learning to a durable destination.
