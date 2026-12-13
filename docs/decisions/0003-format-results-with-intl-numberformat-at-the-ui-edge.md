---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed # accepted at Gate 2 (design review) of run ad-20261213-0036
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research.md F1, F7 (NIST SP 811 / HB 44, MDN `toFixed` and `Intl.NumberFormat`)
informed: implementer and test-engineer agents of the Build stage
---

# Keep conversions unrounded and format with `Intl.NumberFormat("en-GB", 3 fraction digits)` at the UI edge

## Context and Problem Statement

`1 mi = 1.609344 km` exactly, but `km → mi` is a division whose result is not a terminating
decimal, and binary doubles add artefacts (`0.1 + 0.2`). The page must show a stable, readable
number, and tests must be deterministic on every machine and in CI (`docs/prd/km-mi-converter.md`,
AC-2..AC-6). Where is rounding applied, with which algorithm, and how are the tests kept honest?

## Decision Drivers

* Correctness: the pure functions must not lose precision (round-trip within `1e-12` relative,
  AC-5); rounding is a display concern.
* Determinism: output must not depend on the machine locale or Node ICU build.
* Predictable ties: AC-6 fixes `0.0625 → 0.063` (half away from zero), which `halfEven` would
  render as `0.062`.
* Readability: thousands grouping (`1,609.344 km`), no forced trailing zeros (`0 mi`, not
  `0.000 mi`).
* No new dependency for one multiply/divide.

## Considered Options

* A. Pure functions return raw `number`; `formatDistance` uses one module-scoped
  `Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 })` (default `halfExpand`,
  `minimumFractionDigits: 0`) and appends ` <unit>`.
* B. `value.toFixed(3)` (optionally trimmed) in the component.
* C. A decimal library (`big.js` / `decimal.js`) for both arithmetic and formatting.

## Decision Outcome

Chosen option: "A", because it is the only option that gives locale-correct grouping, a documented
tie rule (`halfExpand`) and zero dependencies, while keeping `kmToMi`/`miToKm` free of rounding so
AC-5's round-trip bound holds. The trade-off accepted is a pinned English locale: a French visitor
sees `1,609.344 km` rather than `1 609,344 km`, which the PRD explicitly scopes out (no UI i18n).

### Consequences

* Good, because unit tests compare exact strings for formatting (AC-6) and use tolerances only
  for raw numbers (AC-5), so no `toBe(0.6213711922…)` brittleness.
* Good, because the rounding rule is documented by MDN rather than inferred from `toFixed`
  examples that behave inconsistently (`(2.35).toFixed(1) === "2.4"`, `(2.55).toFixed(1) === "2.5"`).
* Bad, because the formatter is hard-wired to one locale; supporting others later means a locale
  parameter and tests per locale.
* Bad, because values below `0.0005` display as `0` (e.g. `0.0001 km → 0 mi`); acceptable for a
  distance converter and not an AC, but worth a note in the learning doc.
* Follow-up: none.

### Confirmation

`tests/conversion.test.ts` asserts the five AC-6 strings exactly and the AC-5 numeric bounds; a
reviewer checklist item: no `toFixed`, `toPrecision` or `Math.round` in `src/`, and
`Intl.NumberFormat` is constructed in exactly one place (`src/lib/conversion.ts`).

## Pros and Cons of the Options

### A. Raw numbers + `Intl.NumberFormat` at the edge

* Good, because grouping, tie-handling and trailing-zero behaviour are all explicit options.
* Good, because the arithmetic stays a single multiply or divide by the exact constant.
* Neutral, because the locale must be pinned (`"en-GB"`) for determinism; tests do not run under
  the machine locale anyway.
* Bad, because display precision is fixed at 3 fraction digits; very small distances show as `0`.

### B. `toFixed(3)`

* Good, because it is one call with no options.
* Bad, because its rounding on non-representable decimals is inconsistent, it never groups
  thousands, and always uses `.` regardless of locale; trailing zeros would need trimming code.
  Rejected because AC-6 (`1,609.344 km`, `0 mi`) cannot be met without extra string surgery.

### C. Decimal library

* Good, because arithmetic is exact in decimal.
* Bad, because the inputs are already doubles from `Number()`, the whole computation is one
  operation whose error is far below the displayed precision, and it adds a dependency and a
  second number type across the module boundary. Rejected because it solves a problem the ACs
  do not have.

## More Information

* Revisit if: UI localisation is added (then `formatDistance(value, unit, locale)` and a
  locale-aware parser), or if a use case needs more than 3 fraction digits (e.g. surveying).
* Learn more: IEEE 754 ties and `Intl` `roundingMode` values; why `0.0625` is an exact binary tie
  but `2.55` is not · sources checked (2026-12-13, via research.md): NIST SP 811 Appendix B.8,
  NIST HB 44 Appendix C, MDN `Number.prototype.toFixed`, MDN `Intl.NumberFormat` constructor and
  `resolvedOptions`.
