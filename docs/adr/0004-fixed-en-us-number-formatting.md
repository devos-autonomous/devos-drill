---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261212-2353-a-one-page-app-that/research.md` (F7, R9, R10)
informed: implementer of `docs/tasks/km-miles-converter`
---

# Format results with one fixed `en-US` `Intl.NumberFormat` (6 fraction digits, no grouping)

## Context and Problem Statement

The lib returns unrounded numbers (AC-3), but the page must show deterministic strings that unit and E2E tests
can assert (`6.213712`, `1.609344`, `8.04672`, `0`). The research shows `toFixed` has binary-rounding surprises
and pads zeros, and locale-aware formatting would make E2E output depend on the browser locale. How should the
derived value be rendered, and should it be re-editable as valid input?

## Decision Drivers

* Deterministic strings across jsdom, Chromium in CI and production (AC-1, AC-2, AC-9, AC-13).
* No trailing-zero padding (`0` not `0.000000`; `8.04672` not `8.046720`).
* The derived field is an editable input (ADR 0002): its text must itself pass the schema (ADR 0003).
* One formatter instance, reused (MDN guidance; trivial perf).

## Considered Options

* A. One module-level `Intl.NumberFormat('en-US', { maximumFractionDigits: 6, useGrouping: false })` in
  `src/lib/format-distance.ts`.
* B. `Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })` with default grouping (PRD wording as written).
* C. `Number.prototype.toFixed(6)` with trailing-zero stripping.
* D. Locale-aware `Intl.NumberFormat(undefined, …)` using the visitor's locale.

## Decision Outcome

Chosen option: "A. Fixed `en-US`, 6 fraction digits, `useGrouping: false`", because it yields exactly the
acceptance strings, strips trailing zeros natively, and — unlike B — guarantees that the formatted text in the
derived field is valid input for the schema when the visitor edits it (`621371192.237334` rather than
`621,371,192.237334`, which the schema would reject for the comma). This is a refinement of the PRD's one-line
formatter spec; no acceptance value contains a grouping separator, so every AC is unchanged.

### Consequences

* Good, because output strings are identical in jsdom and Chromium regardless of host locale.
* Good, because a visitor can tab into the derived field and keep editing without an immediate format error.
* Bad, because large values lose thousands separators for readability (max `1609344000`), an accepted trade-off
  given the editable-field requirement.
* Bad, because values below `5e-7` display as `0` while the lib still holds the exact number; accepted by the
  PRD's 6-digit policy.
* Follow-up: if the PRD text is updated, note `useGrouping: false` under "Display".

### Confirmation

`tests/converter.test.tsx` asserts `6.213712`, `1.609344`, `1.242742`, `1.553428`, `8.04672`, `0`;
`tests/distance-schema.test.ts` or a dedicated case asserts `distanceSchema.safeParse(formatDistance(1e9 / KM_PER_MILE))`
succeeds (formatted output round-trips through the schema).

## Pros and Cons of the Options

### A. Fixed `en-US`, no grouping

* Good, because deterministic, zero-padding-free and schema-compatible.
* Neutral, because `en-US` is hard-coded; locale output is a PRD non-goal.
* Bad, because no thousands separators.

### B. Fixed `en-US` with default grouping

* Good, because matches the PRD sentence literally and is more readable for large numbers.
* Bad, because the derived field's text (`621,371,192.237334`) fails the schema the moment the visitor edits it;
  rejected because it creates an error the visitor did not cause.

### C. `toFixed(6)` + strip zeros

* Good, because no `Intl` dependency.
* Bad, because binary-rounding artefacts (`(2.55).toFixed(1) === "2.5"`) and extra string surgery to drop zeros;
  rejected because `Intl` already does `halfExpand` rounding and zero stripping correctly.

### D. Visitor-locale formatting

* Good, because the decimal separator matches the visitor's expectations.
* Bad, because E2E strings would differ per machine and the schema accepts `.` only (PRD non-goal R9);
  rejected for determinism.

## More Information

* Revisit if: locale-aware input and output enter scope together, or readability of large numbers becomes a
  user complaint (then a read-only display line with grouping could be added beside the editable field).
* Learn more: `Intl.NumberFormat` rounding modes vs `toFixed` · sources checked (search summaries, 2026-12-12):
  MDN `Number.prototype.toFixed`, MDN `Intl.NumberFormat` constructor.
