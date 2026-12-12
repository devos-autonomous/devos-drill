---
status: proposed
date: 2026-12-12
decision-makers: Caleb (+ AI: Claude Fable 5.1, auto-dev ad-20261212-1940)
consulted: docs/auto-dev/ad-20261212-1940-a-one-page-app-that/research.md (F10, O1)
informed: implementer of task 002
---

# Use `<input type="text" inputmode="decimal">` with our own parser instead of `type="number"`

## Context

The converter has one distance field (`docs/prd/km-mi-converter.md`). AC-5 requires that when a
visitor types `12abc` the field still shows `12abc` and an alert explains the problem. With
`<input type="number">`, browsers set `value` to `""` and `validity.badInput` to `true` for text they
cannot parse (research F10), so a controlled React component cannot echo the input or tell "empty"
from "garbage", and jsdom behaves differently from real browsers. Mobile users still need a numeric
keypad.

## Options

1. **`type="text"` + `inputmode="decimal"` + `parseDistance()` in `src/lib/convert.ts`.** Full control
   of validation; the raw string survives; every error is testable in jsdom; GOV.UK's design system
   made the same move for the same reasons. Cost: we own the parser; no native spinner.
2. **`type="number" step="any"`.** Native keypad and `valueAsNumber`. Rejected: invalid text becomes
   `""` so `E_NAN` cannot be shown (AC-5 impossible), scroll-wheel/arrow keys change values by
   accident, jsdom diverges from browsers.
3. **`type="text"` + `pattern` attribute, native constraint validation.** No JS for the first error.
   Rejected: native validation bubbles are not styleable or reliably announced, and the converted
   value needs JS anyway, so it adds a second validation path.

## Decision

Option 1. The field is `type="text" inputMode="decimal" autoComplete="off"`; all validation runs in
`parseDistance` (ADR-0002) and errors are rendered in a `role="alert"` region linked by
`aria-describedby` with `aria-invalid="true"`.

## Consequences

- Good: AC-4…AC-9 are deterministic in Vitest/jsdom and Playwright alike; the visitor always sees what
  they typed; the accessibility contract (WCAG 3.3.1, 4.1.3) is in our markup, not browser UI.
- Bad: no native step buttons; the decimal keypad on some Android keyboards lacks the locale's decimal
  separator (research F10), acceptable because the parser accepts only `.` anyway and the error text
  shows an example.
- Confirmation: `tests/components/converter.test.tsx` asserts `inputmode="decimal"` (AC-12) and that
  `12abc` remains displayed (AC-5).
- Revisit if: the page grows a locale switch that must accept decimal commas, or if a spinner/step UI
  is requested.
