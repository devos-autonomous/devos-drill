---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed # accepted at Gate 2 (design review) of run ad-20261213-0036
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research.md O4, F10 (W3C WAI forms tutorial, WCAG 3.3.x)
informed: implementer, test-engineer and ui-reviewer agents of the Build stage
---

# Use one value field plus a direction control, not two linked fields

## Context and Problem Statement

The idea says "converts kilometres to miles and back". That can be one field with a direction
switch, two fields that update each other, or a single field that parses a unit suffix. The choice
fixes the component's state model, the ARIA wiring and every UI acceptance item
(`docs/prd/km-mi-converter.md`, AC-1..AC-4, AC-7..AC-12). Which layout gives correct, accessible
behaviour with the smallest test surface?

## Decision Drivers

* One obvious place for the `aria-live` result and one place for the error message (WCAG
  3.3.1: identify the item in error).
* No feedback loops or "last edited" bookkeeping; state small enough to derive everything during
  render.
* Every AC expressible as "type X, see Y" with one input and one output.
* "And back" must still be one interaction away.

## Considered Options

* A. One `Distance` text field, a `Direction` control (`km → mi` default, `mi → km`), and a
  read-only result region.
* B. Two linked fields (`km`, `mi`); typing in either updates the other; the last-edited field is
  the source of truth.
* C. One field with unit suffix parsing (`5 km` → miles, `5 mi` → kilometres).

## Decision Outcome

Chosen option: "A", because the state is just `{ raw, from }`, the result and error are pure
derivations of it, and the result region is a natural single `aria-live="polite"` target. The
direction control is a native `<select>` labelled "Direction" so keyboard and screen-reader
behaviour come for free. The trade-off accepted is one extra interaction to reverse the direction,
which AC-4 turns into a feature: the typed value is kept and re-converted.

### Consequences

* Good, because the component has no `useEffect`, no source-of-truth flag and no risk of the two
  fields rewriting each other's text while the user types.
* Good, because the E2E smoke test is two `fill` calls and two assertions.
* Bad, because converting "the other way" needs a direction change rather than typing into the
  other box.
* Follow-up: none.

### Confirmation

Component tests `tests/converter.test.tsx` for AC-1 (default direction `km → mi`, one textbox, one
status region) and AC-4 (switching direction re-converts without re-typing); `e2e/smoke.spec.ts`
runs against the real page.

## Pros and Cons of the Options

### A. One field + direction control + result region

* Good, because state is minimal and every output is derived.
* Good, because there is exactly one error target and one live region.
* Bad, because reversing takes a direction change.

### B. Two linked fields

* Good, because "and back" is literal and there is no mode to understand.
* Bad, because both fields validate, the last-edited field must be tracked to avoid loops, the
  non-source field's text is rewritten while the other is being typed (confusing for screen-reader
  users), and every AC doubles. Rejected because the test surface and ARIA complexity grow for no
  requirement in the PRD.

### C. Unit-suffix parsing

* Good, because it is a single input with no control.
* Bad, because validation must now parse free text with units, i18n ambiguity appears (`km`,
  `kms`, `kilometres`), and error messages become harder to make specific. Rejected because it
  conflicts with the strict numeric parser (ADR 0002) and the PRD's non-goal of unit
  auto-detection.

## More Information

* Revisit if: user feedback shows the direction control is missed (then a one-click "swap"
  button that flips `from` and keeps `raw` is an additive change, not a redesign).
* Learn more: live regions and the difference between `aria-live` on a persistent element and
  `role="alert"` on a mounted/unmounted one · sources checked (2026-12-13, via research.md): W3C
  WAI forms notifications tutorial, WCAG 2.2 Understanding 3.3.1 and 3.3.3, ARIA21.
