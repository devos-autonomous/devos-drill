---
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: claude-fable-5-1, auto-dev run ad-20261213-0129-a-one-page-app-that)
---

# Validate the distance as a text field through an explicit Zod string → number pipeline

## Context

The input field is the app's only trust boundary. `CLAUDE.md` requires Zod at every boundary; the PRD
requires strict, locale-independent validation with distinct messages for empty, non-numeric, negative
and out-of-range input (AC-5–AC-9) and an accessible error presentation (AC-10). Browser number inputs
and JavaScript coercion both have semantics that silently change meaning (`Number("")` is `0`,
`parseFloat("12px")` is `12`, `<input type="number">` rejects decimals without `step` and mangles
locale input).

## Options

- **V1 — `type="text" inputmode="decimal"` + explicit pipeline:** `z.string().trim()` → `.min(1, 'Enter a distance')`
  → `.regex(/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/, 'Enter a number')` → `.transform(Number)` →
  `.pipe(z.number().nonnegative(...).max(1e15, ...))` → `.transform(n => Object.is(n, -0) ? 0 : n)`.
  Every rejection has its own message; `NaN`, `Infinity`, `1,5`, `12px`, whitespace are all rejected by
  the regex before `Number` runs.
- **V2 — `<input type="number">` + `z.coerce.number()`:** less code, but an emptied field coerces to `0 km`,
  the browser decides what characters are allowed (locale-dependent), and `inputmode`/`step` quirks leak
  into tests.
- **V3 — V1 plus decimal-comma normalisation (`,` → `.`):** friendlier for EU visitors but ambiguous with
  thousands separators (`1,000`); the PRD lists it as a non-goal.

## Decision

V1, exactly as written in the PRD constraint, plus the `-0` normalisation step (the scope-gate review
found `"-0"` passes `nonnegative()` and would display `-0 mi`; verified). The regex, not `Number`, decides
numeric-ness, so the four user-facing messages are exhaustive and typed as a union (`DistanceError`).
Errors are rendered only after the field has been edited (`touched`), which is what separates AC-10 from AC-5.

## Consequences

- Good: validation is a pure function (`parseDistance`) testable without the DOM; the UI never calls
  `Number`, `parseFloat` or `toFixed` on raw input.
- Good: locale-independent — the same string is valid or invalid on every device; `inputmode="decimal"`
  only chooses the mobile keyboard.
- Bad: decimal-comma users get `Enter a number`; accepted and documented as a non-goal (V3 is a spec
  change with its own AC if ever wanted).
- Bad: leading `+` and exponent forms are accepted (`+5`, `1e3`), which some users will not expect;
  harmless and covered by AC-9.
- Follow-up: task 002 amends the PRD constraint and AC-9 with the `-0` rule (design *Follow-ups*).
- Confirmation: unit tests in `tests/convert.test.ts` cover each branch (`""`, `"   "`, `"abc"`, `"12px"`,
  `"1,5"`, `"NaN"`, `"Infinity"`, `"-5"`, `"-0"`, `"0"`, `"1e3"`, `"1e15"`, `"1e16"`), which prove the
  behaviour directly (`""` → `Enter a distance`, `"NaN"` → `Enter a number`, so a coercing input could
  not pass them); plus a reviewer check that `z.coerce` and `type="number"` do not appear. No lint rule.
- Revisit if: a locale-aware input becomes a goal (then V3 or `Intl.NumberFormat` parsing with a
  documented thousands-separator rule).
