---
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: claude-fable-5-1, auto-dev run ad-20261213-0129-a-one-page-app-that)
---

# Keep full-precision numbers, one exact constant, and round only at display with a fixed `en-US` formatter

## Context

AC-4 requires `milesToKm(1) === 1.609344` exactly and a round trip within `1e-12·x` up to `1e15`; AC-1,
AC-8 and AC-9 fix the displayed strings (`6.2137 mi`, `621,371,192,237,333.9 mi`, `0 mi`). NIST SP 811 B.9
gives the international mile as exactly `1.609344 km`; the survey mile is retired. The decisions are
which factor(s) to store, where rounding happens, and which locale formats output.

## Options

- **Single constant, derived reciprocal, raw state, `Intl` at display (R1):** `KM_PER_MILE = 1.609344`;
  `kmToMiles = km / KM_PER_MILE`, `milesToKm = mi * KM_PER_MILE`; state holds the raw string only; the
  parsed double is derived on render and never rounded before display; display =
  `new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(v) + ' mi'|' km'`.
- **Two constants (`0.621371` and `1.609344`):** the usual reciprocal is rounded, so `km → mi → km` drifts
  by ~1e-6 relative — fails AC-4's tolerance by six orders of magnitude.
- **`toFixed(n)` strings in state (R2):** simplest to render, but rounding is applied to the stored value,
  accumulates on direction changes, and `toFixed` on the binary value produces known surprises; also
  returns `"NaN"`/`"Infinity"` if ever reached before validation.
- **Visitor locale (`Intl.NumberFormat(undefined, …)`):** friendlier output, but makes AC strings depend on
  the runner's locale and conflicts with the English-only validation messages.

## Decision

R1 with the formatter fixed to `en-US` and instantiated once at module level. `-0` is normalised to `0`
by the schema (ADR-0003) so the formatter never prints `-0`. The upper-bound error message is a single
`const` literal (`MAX_DISTANCE_MESSAGE = 'Distance must be 1,000,000,000,000,000 or less'`), used both
as the Zod `max` message and as a member of the `DistanceError` union; it is not built from the formatter
at runtime, because that would produce a plain `string` that needs a cast to fit the union. A unit test
asserts that `formatDistance(MAX_DISTANCE, 'km')` yields `1,000,000,000,000,000 km` and that the literal
contains the same digit group, so the bound and the text still cannot silently diverge.

## Consequences

- Good: AC-4 holds by construction (division and multiplication by the same double are within 1 ulp);
  verified for `1, 0.1, 42.195, 1e6, 1e15`.
- Good: deterministic test strings on every CI runner; grouping (`621,371,…`) comes from `Intl`, not
  hand-written code.
- Bad: output is English-formatted for every visitor; accepted for a drill app, and the single formatter
  instance is the one place to change for i18n.
- Bad: at `1e15` the last displayed digit reflects binary rounding (`…333.9`); accepted because the bound
  keeps magnitudes far below 2^53 and the AC pins the exact string.
- Confirmation: `tests/convert.test.ts` asserts `milesToKm(1) === 1.609344`, the round-trip tolerance,
  `formatDistance` outputs for the AC values, and the `MAX_DISTANCE` ↔ `MAX_DISTANCE_MESSAGE` consistency;
  a reviewer check that `toFixed` does not appear in `src/`.
- Revisit if: locale-aware display becomes a goal, or a unit whose factor is not exact in binary needs
  decimal arithmetic.
