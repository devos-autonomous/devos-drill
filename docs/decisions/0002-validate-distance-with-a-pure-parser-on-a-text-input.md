---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed # accepted at Gate 2 (design review) of run ad-20261213-0036
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research.md F3, F4, F5, F6, F10 (Next.js, Zod 4, MDN, GOV.UK Design System, WCAG/ARIA)
informed: implementer and test-engineer agents of the Build stage
---

# Validate the distance with a pure string parser on a text input, client-side only, without Zod

## Context and Problem Statement

The converter has one free-text numeric input and must reject bad input with a message that names
the fix (WCAG 3.3.1/3.3.3). `CLAUDE.md` says "validate every boundary with Zod", but this feature
has no server boundary: the computation runs in the browser and nothing leaves it
(`docs/prd/km-mi-converter.md`, non-goals). Where should validation live, which HTML control should
collect the value, and does the Zod rule apply?

## Decision Drivers

* Every invalid input in AC-8..AC-11 must produce the exact message the AC names; the browser's
  own number parsing (`Number`, `parseFloat`, `type="number"`) accepts or silently drops exactly
  the cases the ACs reject (`1e3`, `0x10`, `Infinity`, `12abc`, empty → `0`).
* Accessibility: GOV.UK and MDN document `type="number"` as poorly handled by assistive
  technology and spin/scroll-prone; `inputmode="decimal"` gives the right mobile keypad.
* Logic must be unit-testable without a DOM (PRD goal: "logic is pure and unit-tested").
* Dependency weight for a one-page app; no `any`; no new env vars.
* `CLAUDE.md`'s Zod rule exists to make boundaries explicit, not to add a schema where no
  boundary exists.

## Considered Options

* A. `<input type="text" inputmode="decimal">` + `parseDistance(raw: string): ParseResult` in
  `src/lib/conversion.ts` as the single validator; computation in a Client Component; negatives
  are an error; no Zod, no server action.
* B. Same text input, but wrap the form state in a Zod schema (`z.string().transform/refine`,
  `z.enum(["km","mi"])`) as research O2-A proposed.
* C. Native `<input type="number" step="any" min="0">` and the browser's constraint validation.
* D. `z.coerce.number()` on the raw string.
* E. A Server Action or Route Handler that validates with Zod and returns the result.

## Decision Outcome

Chosen option: "A", because the ordered rule list in the PRD is already a complete, testable
specification of one function; a schema around it would only re-wrap `parseDistance` and add a
runtime dependency without creating a second boundary. The text input is the only control that
lets the app see exactly what was typed and attach its own message. The trade-off accepted is a
documented exception to the "Zod at every boundary" convention, justified by there being no
boundary: nothing receives the value except the pure function in the same bundle.

Negative distances are rejected (not silently negated) so that `inputmode="decimal"` can be kept
(research F5/R2: keypads without a minus key would otherwise trap users), and `-0`, `-0.0`, `-.0`
are accepted as `+0` (AC-10).

### Consequences

* Good, because every AC-7..AC-12 case is a one-line table entry in a unit test and a DOM
  assertion in a component test; no mocking.
* Good, because the component contains no validation logic — only `parseDistance` →
  `convert` → `formatDistance` and the ARIA wiring.
* Bad, because comma-decimal users get an error instead of a converted value; the message tells
  them to use a dot (PRD out-of-scope: comma acceptance).
* Bad, because the convention exception must be remembered: the day a server boundary appears
  (shared links, an API), a Zod schema is required there, and `parseDistance` may become its
  `transform`.
* Follow-up: the PRD's rule-2 wording is aligned to AC-10 by the next spec editor (see
  `docs/design/km-mi-converter.md`, "Resolved ambiguity").

### Confirmation

Unit tests in `tests/conversion.test.ts` assert the parser table (AC-7..AC-11, including `-0` →
`+0` with `Object.is`); component tests in `tests/converter.test.tsx` assert `aria-invalid`,
`aria-describedby` → error element id, message text and removal (AC-8..AC-12). Reviewer checklist
item: `package.json` has no `zod` dependency and no `src/app/**/actions.ts`/`route.ts` exists for
this feature.

## Pros and Cons of the Options

### A. Text input + pure parser, no Zod

* Good, because the parser is the spec, testable in isolation, and the exact messages are its
  only output besides the number.
* Good, because `inputmode="decimal"` gives the mobile keypad without `type="number"`'s problems.
* Neutral, because the app must do all parsing itself — but that is what the ACs require anyway.
* Bad, because it is an explicit exception to a `CLAUDE.md` convention and must be recorded (this
  ADR).

### B. Text input + Zod schema around the parser

* Good, because it honours the convention literally and gives `safeParse`'s discriminated union.
* Bad, because the schema's `refine` would call the same `parseDistance` rules; it adds a runtime
  dependency and a second place for messages to drift. Rejected because there is no boundary to
  guard — the schema would validate a value handed from one function to the next in the same
  module.

### C. Native `type="number"`

* Good, because it needs no code.
* Bad, because Chrome drops non-numeric characters silently (no feedback for `12abc`), `1.1` is
  invalid without `step`, large values can render in exponent form, and `valueAsNumber` is `NaN`
  for both empty and bad input; GOV.UK moved away from it for accessibility. Rejected because the
  ACs' error paths cannot be produced reliably.

### D. `z.coerce.number()`

* Good, because it is a one-liner.
* Bad, because `Number("")`/`Number("   ")` → `0` makes an empty field valid, and `1e3`, `0x10`,
  `Infinity` are accepted. Rejected because it fails AC-7 and AC-8 by construction.

### E. Server Action / Route Handler with Zod

* Good, because it is the canonical Next.js place for Zod validation.
* Bad, because a round trip per keystroke contradicts the "live" requirement, needs a running
  server for every conversion (static hosting no longer sufficient) and adds latency for a
  multiply. Rejected because the PRD excludes any server step (non-goal; research F3).

## More Information

* Revisit if: any value leaves the browser (URL-shareable state, an API, analytics), or if a
  locale-aware input (comma decimals) is added — then the parser needs `Intl`-based parsing and the
  boundary needs a Zod schema per `CLAUDE.md`.
* Learn more: WCAG SC 3.3.1/3.3.3 and technique ARIA21; why `Number()` and `parseFloat()` are not
  validators · sources checked (2026-12-13, via research.md): Zod 4 API and v4 changelog, MDN
  `Number`, `parseFloat`, `<input type=number>`, `valueAsNumber`, `ValidityState.badInput`, GOV.UK
  text-input guidance (June 2026) and the 2020 engineering post, W3C WAI forms tutorial, Next.js
  server/client boundary guide.
