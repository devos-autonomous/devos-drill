---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed # accepted at Gate 2 by the owner
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261213-0311-a-one-page-app-that/research.md` (O2, O4, O5)
informed: implementer and test-engineer of `docs/tasks/km-mi-converter`
---

# Validate the raw string with a Zod regex schema under a fixed dot-decimal, en-US number policy

## Context and Problem Statement

The input field is the only trust boundary in this feature and CLAUDE.md requires every boundary to be
validated with Zod. Browsers and JavaScript both make bad numbers look good: `<input type="number">`
reports `""` for garbage and silently drops keystrokes, `Number("")` is `0`, `parseFloat("12abc")` is
`12`, `z.coerce.number()` accepts `""`. Output formatting is locale-dependent by default, which would
make the derived field unparseable by our own parser on `,`-locales. How is input accepted, rejected and
displayed?

## Decision Drivers

* Bad input must be observable and rejected deterministically with our own messages (AC-5, AC-6, AC-7).
* Mobile users need a decimal keypad; screen-reader users need no spinbutton surprises (AC-9).
* The derived value must be re-parseable whatever the browser locale (AC-11).
* Round-trips must stay exact to 1e-9 (AC-3), so state keeps full precision.

## Considered Options

* A. `<input type="text" inputmode="decimal" autocomplete="off">`; Zod on the trimmed string
  (`regex` → `transform(Number)` → `pipe(z.number().nonnegative().max(1e15))`); one fixed formatter
  `Intl.NumberFormat('en-US', { maximumFractionDigits: 6, useGrouping: false })`.
* B. `<input type="number" step="any" min="0">` with native constraint validation.
* C. Option A's element, but accept `,` as decimal and format with the user's locale.

## Decision Outcome

Chosen option: "A", because it is the only option where the component actually receives the bad string
(so AC-5 is testable), the policy is explicit (digits, one optional `.`, optional `-`; no exponent, hex,
comma or grouping; `0 ≤ x ≤ 1e15`), and a fixed formatter guarantees the derived text is re-parseable and
test assertions are machine-independent.

### Consequences

* Good, because `parseDistance` is a pure function with a three-way result (`empty | ok | error`) that
  both the component and the unit tests consume.
* Good, because display strings are identical on every machine and locale.
* Bad, because visitors on `,`-locales whose keypad lacks `.` cannot enter decimals; they get the format
  error, which names the `.` separator. Accepted as a PRD open question.
* Bad, because large values are displayed without grouping, which is harder to read; accepted for
  re-parseability.
* Follow-up: none; see "Revisit if".

### Confirmation

`tests/lib/convert.test.ts` asserts each rejection string in the AC-5 list and the three messages;
`tests/app/converter.test.tsx` asserts AC-11's `1609.344` (no grouping). A grep for `z.coerce` and
`type="number"` in `src/` returning nothing is the reviewer check.

## Pros and Cons of the Options

### A. Text input, Zod on the string, fixed en-US formatter

* Good, because no spinbutton, no scroll/arrow increments, decimal keypad on mobile.
* Good, because `""` is handled explicitly (clear, no error) instead of coerced to `0`.
* Bad, because we own the validation rules (there is no native `validity` help).

### B. `type="number"`

* Good, because `min`/`step` validation comes for free.
* Bad, because non-numeric input is invisible to the page (the value is `""`), so AC-5 cannot be asserted;
  keystrokes are dropped without feedback; wheel/arrow keys change the value. Rejected because it makes
  "rejects bad input" untestable and less accessible.

### C. Accept `,`, locale-aware output

* Good, because `,`-locale keypads work.
* Bad, because `1,000` is ambiguous (thousand or 1.0?), locale output breaks the derived-field
  re-parse (AC-11) and tests become machine-dependent. Rejected because correctness and determinism
  outrank the convenience for a first page.

## More Information

* Revisit if: users on `,` locales report they cannot type decimals (then normalise `,` → `.` in
  `parseDistance` and define `1,000`), or a second consumer needs grouped display (then add a second,
  display-only formatter; never change the field formatter).
* Learn more: Zod 4 `coerce` and `pipe` semantics; MDN `inputmode` and `<input type="number">`
  accessibility notes · sources checked: zod.dev API/changelog, MDN `Number`/`parseFloat`/`inputmode`/
  `Intl.NumberFormat`, NIST SP 811 B.8 (via the research notes, 2026-12-13).
