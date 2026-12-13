---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261213-0646-a-one-page-app-that/research.md` (Options A, Risks)
informed: implementer of task 002, test-engineer
---

# Validate distance input with a text field and one shared Zod schema

## Context and Problem Statement

The converter (`docs/prd/km-mile-converter.md`) takes one free-text number per field and must reject text, scientific
notation, repeated separators, negatives and values above 1e12 with exact, testable error messages (AC-6 to AC-11),
while accepting a single decimal comma (AC-10). `CLAUDE.md` requires Zod at every boundary. Which input element do we
use, and where does the validation rule live, so that behaviour is identical in Vitest/jsdom, Playwright/Chromium
and every visitor's browser?

## Decision Drivers

* Deterministic, exact error text that tests can assert (AC-7, AC-8, AC-9 name the strings).
* The app must see what the user actually typed, including invalid text, to pick the right message.
* One rule shared by the component and the tests; no second validator to drift (CLAUDE.md "reuse before create").
* Accessibility: WCAG 3.3.1 via ARIA21 (`aria-invalid` + `aria-describedby` + live region); avoid the `spinbutton`
  pitfalls MDN documents for `type="number"`.
* Mobile keyboard with digits and a decimal separator.

## Considered Options

* A. `<input type="text" inputmode="decimal">` + one Zod 4 schema in `src/lib/convert.ts` (`parseDistance`).
* B. `<input type="number" step="any">` with the browser's `ValidityState` (`badInput`, `rangeUnderflow`, …).
* C. Native constraint validation only (`required`, `min`, `max`, `pattern`) with browser-generated messages.

## Decision Outcome

Chosen option: "A. text field + shared Zod schema", because it is the only option where the application sees the raw
string on invalid input (a `type="number"` field reports `""` for `abc` or `1e`), so the three distinct messages can be
chosen deterministically, and it satisfies the Zod-at-every-boundary rule with a single schema reused by the
component, the unit tests and the RTL tests. The trade-off accepted is writing the number grammar ourselves:
`^[+-]?(\d+([.,]\d*)?|[.,]\d+)$`, trimmed, `,` normalised to `.`, then `z.number().nonnegative().max(1e12)`. Empty or
whitespace input is classified as `empty` *before* the schema, because `Number('')` is `0`. Scientific notation and
thousands grouping are rejected by design (a single `,` with no `.` is a decimal separator; anything else with more
than one separator is "not a number").

### Consequences

* Good, because every error string in the acceptance contract is produced by our code and asserted verbatim.
* Good, because the same `parseDistance` runs in Node, jsdom and the browser with no locale dependence.
* Good, because `inputmode="decimal"` still gives the numeric keyboard on mobile without any validation side effects.
* Bad, because there is no native spinner or arrow-key increment; accepted, the PRD does not ask for one.
* Bad, because `1e3` and `1,000` are rejected although some users consider them valid; accepted and documented in
  the error copy ("for example 12.5").
* Follow-up: none beyond task 002's tests; i18n of the messages is a PRD non-goal.

### Confirmation

* `tests/lib/convert.test.ts` table-tests `parseDistance` over every literal in AC-6 to AC-10.
* `tests/components/Converter.test.tsx` asserts `role="textbox"`, `inputmode="decimal"`, `aria-invalid`,
  `aria-describedby` → `role="alert"` with the exact text.
* Reviewer checklist: no second number parser or regex in `src/components/`; grep for `type="number"` returns nothing.

## Pros and Cons of the Options

### A. text field + shared Zod schema

* Good, because raw input is visible; error classification is ours; one schema, one source of truth.
* Good, because ARIA21 pattern fits directly (`role="textbox"` + `aria-invalid` + described-by alert).
* Neutral, because Zod adds ~10–15 kB gzipped to the client bundle; acceptable for one page.
* Bad, because the grammar and copy are hand-written and must be tested (they are, by the AC tables).

### B. `type="number" step="any"`

* Good, because the browser supplies a spinner and `badInput`.
* Bad, because on invalid text `.value` is `""`, so `abc` and empty are indistinguishable to the app; the three AC
  messages cannot be chosen reliably.
* Bad, because decimal-separator handling is locale- and browser-specific (MDN), making RTL and Playwright results
  diverge. Rejected because the acceptance strings would not be deterministic.

### C. Native constraint validation only

* Good, because it is the least code.
* Bad, because messages are browser-generated (untestable, not ours) and Zod is bypassed. Rejected because it fails
  both the exact-message ACs and the CLAUDE.md boundary rule.

## More Information

* Revisit if: a PRD asks for scientific notation, grouping separators or locale-aware input; then widen the grammar
  (or use `Intl` parsing) in `parseDistance` without changing the component.
* Learn more: WCAG technique ARIA21; Zod 4 `z.number()` finiteness and `safeParse` discriminated union · sources
  checked (2026-12-13, via research stage): zod.dev/api, zod.dev/v4/changelog, MDN `input/number` and `inputmode`,
  w3.org ARIA21.
