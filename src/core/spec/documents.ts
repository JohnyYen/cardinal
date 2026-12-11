import type { CreateSpecInput } from "./contracts.ts"

export const REQUIRED_SPEC_SECTIONS: readonly string[] = Object.freeze([
  "# Spec:",
  "- Spec ID:",
  "## Context",
  "## Problem",
  "## Domain",
  "## Existing Behavior",
  "## Functional Requirements",
  "## Non-Functional Requirements",
  "## Business Rules",
  "## Constraints",
  "## Technical Design",
  "## Acceptance Criteria",
  "## Traceability",
  "## Decisions",
  "## References",
])

export const REQUIRED_PHASES_SECTIONS: readonly string[] = Object.freeze([
  "# Phases:",
  "- Spec ID:",
  "## Phase 1",
])

export interface InitialSpecDocuments {
  readonly spec: string
  readonly phases: string
}

export function createInitialDocuments(input: CreateSpecInput, now: Date = new Date()): InitialSpecDocuments {
  const date = now.toISOString().slice(0, 10)
  const title = oneLine(input.title)
  const description = input.description.trim()

  const spec = `# Spec: ${title}
- Spec ID: ${input.id}
- Title: ${title}
- Created: ${date}
- Updated: ${date}
- Actor: ${oneLine(input.actor)}

## Context

${description}

## Problem

Describe the problem this change resolves and the affected actors.

## Domain

Describe the business domain, terminology, and relevant entities.

## Existing Behavior

Describe the current observed behavior and its evidence.

## Functional Requirements

## Non-Functional Requirements

## Business Rules

## Constraints

## Technical Design

Describe the chosen design, boundaries, contracts, and rejected alternatives.

## Acceptance Criteria

## Traceability

| Requirement | Phase | Code | Test | Commit/Evidence |
| --- | --- | --- | --- | --- |

## Decisions

## References
`

  const phases = `# Phases: ${title}
- Spec ID: ${input.id}
- Created: ${date}
- Updated: ${date}
- Actor: ${oneLine(input.actor)}

## Phase 1: Problem discovery and delivery plan
- Objective: Understand the problem and define a verifiable first delivery.
- Tasks:
- Dependencies:
- Deliverables:
- Verification:
- Evidence:
- Status: pending
`

  return Object.freeze({ spec, phases })
}

export function parseSpecTitle(content: string): string | undefined {
  const title = content.match(/^# Spec:\s*(.+)$/m)?.[1]?.trim()
  if (title) return title
  return content.match(/^- Title:\s*(.+)$/m)?.[1]?.trim()
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim()
}
