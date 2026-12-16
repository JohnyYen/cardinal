---
name: create-formal-verification-skill
description: "Trigger: formal verification, TLA+, Lean, model checking, prove a property. Choose the right checker for one risky property and write a project Skill that rechecks it."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Create Formal Verification Skill

## Activation Contract

Use when a property matters, is costly to get wrong, and tests rarely reach it - races, retries, locks, ordering, state machines, parsers - or when the user asks to prove, model-check, or formally verify something. Produce one project-local Skill that rechecks one property.

## Hard Rules

- Pick the target from the code: the strongest property worth proving, not the easiest to verify. State the promise, the harm if broken, and why tests miss it.
- The question picks the tool; never the other way around. Name the tool and why.
- If the tool is unavailable, say so. Never claim a check ran, and never install TLA+, Lean, or a verifier without authorization.
- Verify one property, not a portfolio.
- Show the check failing on a deliberately broken variant before trusting it. A check never seen to fail proves nothing.
- If the current code already breaks the property, return the counterexample as a short sequence in the code's terms and reproduce it in the real code before reporting it as a product bug. Layering: the formal artifact proves the counterexample within its bounds; the reproduction proves it is real, not a modeling error. Keep the property as stated; never weaken it to make it pass.
- Escalate a proven finding to a constraint: a deterministic defect confirmed by the check and the reproduction becomes a regression test, lint rule, or type constraint in the project suite, with the formal artifact kept as the proof. Evidence alone does not prevent recurrence.
- Do not change product code unless the user asks.
- The generated Skill records the property, tool and bounds, one run command, which code each check covers, and the commit where it last matched. Coverage is commit-specific: after a refactor the check may pass on code that no longer exists.
- Hand off honestly: what was verified, with which tool and bounds, what was found, and what it does not cover. A pass covers the model or the bound, not the whole system.

## Decision Gates

| Question | Tool |
| --- | --- |
| Can events happen in a bad order? | Model checker over a small model - TLA+ with TLC by default. |
| Does the code behave for every input? | A verifier that runs on the code: property-based testing with generated inputs, fuzzing, or bounded model checking (CBMC, Kani) when available. |
| Must it hold at every size? | An interactive proof - Lean 4 or the project's prover. |
| No verifier exists for the language | Say so; test the real code with generated inputs, not a hand-written model of the function. |
| The property already fails | Return the counterexample, reproduce it in code, and do not weaken the property. |
| Model drift is likely | Record coverage and commit; hand maintenance to `maintain-formal-verification-skill`. |
| Tool missing | Report it and propose installation only with authorization. |

## Execution Steps

1. Read the code and find a promise that harms users if broken and that tests rarely reach.
2. State the property precisely: invariant, temporal property, or theorem.
3. Pick the tool by the question and check its availability and version.
4. Build the smallest faithful model or harness; keep the model-to-code mapping explicit.
5. Run the check and show it failing on a broken variant.
6. Run it on the real code or model. If it fails, reproduce the counterexample in the real code, return it, and keep the property.
7. Use `statechart` when the property is about states and a reviewer must see it.
8. Write `formal-<property>/SKILL.md` from `references/formal-skill-template.md`, then prove it once end to end.
9. Hand off the generated Skill, the evidence, and the limits.

## Output Contract

Return the property, tool with version and bounds, result (proved / checked within bounds / counterexample / inconclusive), evidence, the code reproduction for any counterexample, coverage (code paths and commit), the generated Skill path, and what is not covered.

## References

- `references/formal-skill-template.md` - skeleton for the generated formal verification Skill.
- `../statechart/SKILL.md` - turning a checked model into a legible chart.
- `../blast-radius/SKILL.md` - finding the risky shared contracts first.
- `../show-me-your-work/SKILL.md` - evidence and honest check status.
- `../tdd/SKILL.md` - turning a reproduced defect into a failing regression test.
- `../../CARDINAL-PRD-v1.1.md` - CARDINAL product requirements and Engineering Profile scope.
