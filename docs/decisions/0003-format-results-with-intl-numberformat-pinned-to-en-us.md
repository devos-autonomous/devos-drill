---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261213-0646-a-one-page-app-that/research.md` (Option D, Risks)
informed: implementer of task 002, test-engineer
---

# Format results with `Intl.NumberFormat` pinned to `en-US`, plain decimal, ≤ 3 fraction digits

## Context and Problem Statement

The numeric result of a conversion is kept unrounded (AC-2 compares with a tolerance), but the field must show a
short, deterministic string: `halfExpand`, at most 3 fraction digits, no trailing zeros, no grouping separators, `.`
as decimal (AC-3, AC-4, AC-5, AC-9: `"3.107"`, `"42.165"`, `"1"`, `"62137.119"`, `"621371192237.334"`). The string
must be identical in Vitest/jsdom on Node 22, in Playwright/Chromium and in visitors' browsers. How do we produce it?

## Decision Drivers

* Byte-identical output across Node ICU, jsdom and Chromium regardless of the runner's locale.
* The exact AC strings: trailing zeros dropped, no grouping, no unit suffix inside the field value.
* One formatter (`formatDistance`) in `src/lib/convert.ts`, no string surgery in the component.
* Readable code the implementer cannot get subtly wrong.

## Considered Options

* A. `new Intl.NumberFormat('en-US', { maximumFractionDigits: 3, useGrouping: false })` (style `decimal`,
  default `roundingMode: 'halfExpand'`, default `minimumFractionDigits: 0`).
* B. `Intl.NumberFormat('en', { style: 'unit', unit: 'kilometer' | 'mile', maximumFractionDigits: 3 })`, giving
  `"3.107 mi"`-style output.
* C. `value.toFixed(3)` followed by a regex to strip trailing zeros (and the `.`), or `Number(value.toFixed(3))` +
  `String()`.

## Decision Outcome

Chosen option: "A. `Intl.NumberFormat('en-US')`, decimal style, `useGrouping: false`", because it yields exactly the
AC strings with no post-processing, rounds `halfExpand` on the double's exact value by specification, drops trailing
zeros by default and is immune to the runner's locale once the tag is pinned. The formatter is created once at module
scope. `formatDistance` is the single place that normalises `-0`: it calls `format(value + 0)`, because
`Intl.NumberFormat.format(-0)` returns `"-0"` and `parseDistance` deliberately does not touch the sign (`-0` is a
valid non-negative input; only its display matters). `signDisplay: 'negative'` would do the same but is newer
(ES2023) and less obvious to a reader than `+ 0`.

### Consequences

* Good, because `formatDistance` is one line of intent and the AC table test documents the rule.
* Good, because `useGrouping: false` and the pinned locale make `"62137.119"` and `"621371192237.334"` deterministic.
* Bad, because the field shows no unit text; accepted, the visible `<label>` ("Kilometres"/"Miles") carries the unit
  and the AC strings forbid a suffix.
* Bad, because half-way cases are decided on the binary value, not the decimal the user "sees" (e.g. values like
  `x.xxx5` that are not exactly representable); accepted and documented; tests use the AC literals, which are not
  at a tie.
* Follow-up: none.

### Confirmation

* `tests/lib/convert.test.ts` table: `formatDistance` over the AC inputs, `formatDistance(-0) → "0"`, plus
  `100000 → "62137.119"` (no grouping) and `1.609344 km → "1"` (no trailing zeros).
* Vitest runs under Node 22's full ICU; a divergence between runner and browser would fail the RTL and Playwright
  assertions on `"3.107"`.

## Pros and Cons of the Options

### A. Intl, decimal style, pinned locale

* Good, because exact AC output, spec-defined rounding, no string manipulation.
* Neutral, because requires remembering to pin the locale and disable grouping (both are in one constant).
* Bad, because no unit label in the value (by design here).

### B. Intl, unit style

* Good, because localised unit labels for free.
* Bad, because output (`"3.107 mi"`, `"3.107 mi."`, `"3.107 miles"`) depends on `unitDisplay` and the ICU data of
  the runtime, so RTL and Chromium may differ, and the AC strings contain no unit. Rejected because it contradicts
  the acceptance contract and adds an ICU-data risk.

### C. `toFixed(3)` + strip zeros

* Good, because no `Intl` dependency.
* Bad, because `toFixed` has documented surprises on binary representation and needs a regex to strip `.000` /
  trailing zeros; two steps that both need tests; `-0` handling is still manual. Rejected because A gets the same
  determinism with less code.

## More Information

* Revisit if: a PRD asks for locale-aware display (grouping, `,` decimal) or a unit suffix inside the field; then
  switch the locale tag or `style` in the single formatter and update the AC strings.
* Learn more: ECMA-402 `Intl.NumberFormat` rounding modes, `Number.prototype.toFixed` pitfalls · sources checked
  (2026-12-13, via research stage): MDN `Intl/NumberFormat/NumberFormat`, MDN `Number/toFixed`.
