---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261212-2353-a-one-page-app-that/research.md` (F5, O4)
informed: implementer of `docs/tasks/km-miles-converter`
---

# Validate the raw input string with one ordered Zod schema instead of coercing to a number

## Context and Problem Statement

`CLAUDE.md` requires Zod at every boundary; here the boundary is the text field. The PRD fixes four rejection
reasons with exact messages (empty, negative, format, maximum) and requires that a trailing `.` be accepted
while typing. `z.coerce.number()` is `Number(input)`, which turns `""` and `"  "` into `0`, accepts `1e3`,
`Infinity` and `-0`, and reports every failure as the same `invalid_type` issue. How should the string be
validated so each acceptance item yields its exact message and nothing is silently coerced?

## Decision Drivers

* Exact, distinct messages per failure (AC-5..AC-8, AC-14) with a deterministic order of precedence.
* No silent coercion: empty must never become `0`; `1e3`, `1,5`, `+5`, `-0` must be rejected.
* `2.` and `.5` must pass and parse to `2` and `0.5` (AC-9, AC-14).
* One schema shared by the component and the unit tests (reuse before create).

## Considered Options

* A. `z.string()` schema that trims and then applies four ordered checks (empty → negative regex → whitelist
  regex → max) via `superRefine`/`check`, emitting exactly one issue; output is `Number(trimmed)`.
* B. `z.string().trim().min(1).pipe(z.coerce.number().nonnegative().max(1e9))`.
* C. No Zod: `Number()` plus hand-written `if` checks in the component.
* D. Native HTML constraint validation (`pattern`, `max`) with `setCustomValidity`.

## Decision Outcome

Chosen option: "A. Ordered string schema with a whitelist regex", because it is the only option that produces
the four exact messages in the required order, rejects every non-canonical form (`1e3`, `-0`, `+5`, `1,5`)
without exceptions for `2.`, and keeps the boundary in `src/lib/` where both the UI and the tests import it.

### Consequences

* Good, because every message and the limit live in one module (`DISTANCE_MESSAGES`, `MAX_DISTANCE`) that
  tests import, so acceptance strings cannot drift between code and tests.
* Good, because `safeParse` returns at most one issue; the component reads `issues[0].message` with no
  flatten/treeify step.
* Bad, because the regex whitelist is stricter than `Number()`; legitimate forms like `+5` or `1e3` are
  rejected by design (PRD non-goals), and locale input would need a new preprocessing step.
* Follow-up: none.

### Confirmation

`tests/distance-schema.test.ts` is table-driven over the twelve AC-14 inputs and asserts the message or parsed
value for each; `tests/converter.test.tsx` asserts the same messages through the DOM.

## Pros and Cons of the Options

### A. Ordered string schema with whitelist regex

* Good, because order of checks is explicit and matches the PRD; each failure maps to one message.
* Good, because `Number(trimmed)` is only called after the whitelist passes, so `NaN`/`Infinity` are impossible.
* Bad, because two regexes to maintain; mitigated by the AC-14 table test.

### B. `trim().min(1).pipe(z.coerce.number())`

* Good, because idiomatic Zod and short.
* Bad, because `"abc"`, `"--1"`, `"-"` all become one `invalid_type` issue, `"-0"` coerces to `-0` and passes
  `.nonnegative()`, and `"1e3"` is accepted; rejected because AC-6/AC-7/AC-14 cannot be satisfied without
  pre-checks that reimplement option A anyway.

### C. Plain `Number()` + `if` chains in the component

* Good, because no library.
* Bad, because it violates "Zod at every boundary", is not reusable by tests without rendering, and has the
  same `Number("")===0` trap; rejected on convention.

### D. Native constraint validation

* Good, because no JavaScript validation code.
* Bad, because messages are browser-controlled and not deterministic across Chromium/jsdom, and the ordering of
  `pattern` vs `max` violations is not specified; rejected because tests must assert exact text.

## More Information

* Revisit if: locale input (`1,5`), negative values or scientific notation enter scope.
* Learn more: Zod 4 `check`/`superRefine` and `z.coerce` semantics · sources checked (search summaries,
  2026-12-12): zod.dev/api, zod.dev/v4/changelog, zod.dev/error-formatting, zod discussion #2814.
