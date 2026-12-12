---
status: proposed
date: 2026-12-12
decision-makers: Caleb (+ AI: Claude Fable 5.1, auto-dev ad-20261212-1940)
consulted: docs/auto-dev/ad-20261212-1940-a-one-page-app-that/research.md (F11, O4)
informed: implementer of task 002
---

# Format results with a pinned `Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 })`

## Context

The converted value must display with at most three decimals, thousands grouping, and "school"
rounding: AC-11 requires `formatDistance(1.0005, "km")` → `1.001 km` and
`formatDistance(1000000 / 1.609344, "mi")` → `621,371.192 mi`. `Number.prototype.toFixed` rounds on
the binary representation, so `(1.005).toFixed(2) === "1.00"` (research F11). Tests run in jsdom
(Node ICU) and in Chromium, whose default locales may differ from the developer's machine.

## Options

1. **`Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 })` with the default `roundingMode: "halfExpand"`, unit label appended as ` km` / ` mi`.**
   Correct rounding, grouping, deterministic once the locale is pinned; the formatter is created once
   at module level. Cost: locale must also be pinned in Playwright for consistency.
2. **`toFixed(3)` then strip trailing zeros and add grouping by hand.** Trivial to write. Rejected:
   wrong on half cases (AC-11 fails) and re-implements grouping.
3. **`Intl.NumberFormat` with `style: "unit", unit: "kilometer" | "mile"`.** Built-in unit label.
   Rejected: `unitDisplay: "short"` yields `km` and `mi` in `en-GB` today but the exact string is
   CLDR-dependent and can change between ICU versions; the PRD fixes the output as `<number> km` /
   `<number> mi`, so appending our own label is the stable choice.
4. **Return the unrounded number and let the component round.** Keeps the pure function exact.
   Rejected as a standalone option: display rounding is still needed somewhere and AC-11 tests the
   formatted string; `kmToMiles`/`milesToKm` already return the unrounded number for AC-10.

## Decision

Option 1, in `formatDistance(value, unit)` inside `src/lib/convert.ts`; `playwright.config.ts` sets
`use.locale: 'en-GB'` so the browser-side rendering matches the unit tests.

## Consequences

- Good: AC-1, AC-2, AC-8, AC-11 are exact string assertions with no float tolerance; no third-party
  formatting dependency.
- Bad: output is British-English formatting for everyone; a decimal-comma locale sees `6.214 mi`.
  Accepted per PRD non-goals (no locale switching).
- Confirmation: `tests/lib/convert.test.ts` (AC-11) and the `@smoke` e2e (AC-13) assert the literal
  strings; a review grep for `toFixed` must find nothing.
- Revisit if: locale switching is added (pass the locale through and accept it in the parser), or an
  ICU update changes `en-GB` grouping (it has not since CLDR 1.x).
