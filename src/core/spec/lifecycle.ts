import {
  SPEC_DIRECTORIES,
  SPEC_LIFECYCLES,
  specFailure,
  specSuccess,
  type SpecLifecycle,
  type SpecResult,
} from "./contracts.ts"

const TRANSITIONS: Readonly<Record<SpecLifecycle, readonly SpecLifecycle[]>> = Object.freeze({
  new: Object.freeze(["specifying"]),
  specifying: Object.freeze(["in_progress", "new"]),
  in_progress: Object.freeze(["integrated", "specifying"]),
  integrated: Object.freeze([]),
})

export interface LifecycleTransitionRequest {
  readonly from: SpecLifecycle
  readonly to: SpecLifecycle
  readonly expectedCurrent?: SpecLifecycle
  readonly reason?: string
}

export interface ValidatedTransition {
  readonly from: SpecLifecycle
  readonly to: SpecLifecycle
  readonly rollback: boolean
}

export function isSpecLifecycle(value: unknown): value is SpecLifecycle {
  return typeof value === "string" && (SPEC_LIFECYCLES as readonly string[]).includes(value)
}

export function lifecycleFromDirectory(directory: string): SpecLifecycle | undefined {
  for (const lifecycle of SPEC_LIFECYCLES) {
    if (SPEC_DIRECTORIES[lifecycle] === directory) return lifecycle
  }
  return undefined
}

export function directoryForLifecycle(lifecycle: SpecLifecycle): string | undefined {
  return SPEC_DIRECTORIES[lifecycle]
}

export function canTransition(from: SpecLifecycle, to: SpecLifecycle): boolean {
  if (!isSpecLifecycle(from) || !isSpecLifecycle(to)) return false
  return TRANSITIONS[from].includes(to)
}

export function isRollback(from: SpecLifecycle, to: SpecLifecycle): boolean {
  return (from === "specifying" && to === "new") || (from === "in_progress" && to === "specifying")
}

export function validateLifecycleTransition(request: LifecycleTransitionRequest): SpecResult<ValidatedTransition> {
  const { from, to, expectedCurrent, reason } = request ?? ({} as LifecycleTransitionRequest)

  if (!isSpecLifecycle(from) || !isSpecLifecycle(to)) {
    return specFailure("INVALID_TRANSITION", "Both the current and target lifecycle must be valid.")
  }
  if (expectedCurrent !== undefined && expectedCurrent !== from) {
    return specFailure(
      "LIFECYCLE_CONFLICT",
      `Expected lifecycle '${expectedCurrent}' but found '${from}'.`,
    )
  }
  if (!canTransition(from, to)) {
    return specFailure("INVALID_TRANSITION", `Transition '${from}' -> '${to}' is not allowed.`)
  }

  const rollback = isRollback(from, to)
  if (rollback && !reason?.trim()) {
    return specFailure("INVALID_TRANSITION", "A rollback requires an explicit reason.")
  }

  return specSuccess(Object.freeze({ from, to, rollback }))
}
