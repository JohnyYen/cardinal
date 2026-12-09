---
name: typescript-best-practices
description: "Trigger: TypeScript, .ts files, type design, compiler errors. Improve type safety without hiding runtime validation."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# TypeScript Best Practices

## Activation Contract

Use when implementing or reviewing TypeScript code, public types, or compiler diagnostics.

## Hard Rules

- Prefer explicit domain types and discriminated unions over loosely shaped values.
- Use `unknown` at untrusted boundaries and validate before narrowing; avoid `any` and unjustified casts.
- Preserve runtime checks: TypeScript annotations do not validate JSON, config, or external input.
- Do not claim static type safety without running the configured typechecker.

## Decision Gates

| Boundary | Type strategy |
| --- | --- |
| Trusted internal invariant | Use the narrowest domain type. |
| External or persisted input | Accept unknown data and validate it explicitly. |

## Execution Steps

1. Locate the compiler settings and existing type conventions.
2. Define types around domain invariants and error cases.
3. Keep runtime validation at configuration, I/O, and serialization boundaries.
4. Run the project's typecheck and tests; report unavailable checks honestly.

## Output Contract

Return the types changed, the invariants they encode, and exact static/runtime checks performed.

## References

None.
