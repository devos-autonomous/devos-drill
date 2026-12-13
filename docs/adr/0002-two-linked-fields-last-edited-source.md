---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261212-2353-a-one-page-app-that/research.md` (O3, F6)
informed: implementer of `docs/tasks/km-miles-converter`
---

# Use two linked text inputs where the last-edited field is the single source of truth

## Context and Problem Statement

The PRD asks for conversion "in either direction, live", with explicit accessible validation messages. The UI
must support km→mi and mi→km without a feedback loop between fields, give mobile users a decimal keypad, and
expose an error state that tests can assert (`aria-invalid`, `aria-describedby`). Which input model and input
element type should the page use?

## Decision Drivers

* "And back" must be natural: no extra click to change direction (AC-1, AC-2, AC-13).
* Validation feedback must be explicit text, not silent coercion or dropped characters (AC-5..AC-8).
* Accessibility: GOV.UK and MDN guidance on numeric input; screen-reader announcements.
* Deterministic, synchronous behaviour per keystroke (AC-9: `2` → `2.` → `2.5`).

## Considered Options

* A. Two linked fields (`Kilometres`, `Miles`), `type="text" inputmode="decimal"`; the last-edited field is the
  source, the other is derived from it on every render; inline error bound with `aria-invalid`/`aria-describedby`.
* B. One field plus a direction toggle and a Convert button (explicit submit).
* C. Two fields using `type="number" step="any"` and native constraint validation.

## Decision Outcome

Chosen option: "A. Two linked text fields with last-edited source", because it covers both directions with no
mode switch, gives a decimal keypad via `inputmode="decimal"`, and lets the app own the error text so each
acceptance item has an exact message to assert. The feedback-loop risk is removed structurally by storing only
`{ source: 'km' | 'mi' | null, raw: string }` and deriving the other field, never writing it back to state.

### Consequences

* Good, because editing either field is the direction switch; AC-13 (editing Miles clears a Kilometres error)
  falls out of the single-state model for free.
* Good, because `type="text"` means no scroll-wheel increments, no silently dropped characters, and no minus
  key needed (distances are non-negative), matching GOV.UK's June 2026 guidance.
* Bad, because the browser offers no native validation; the app must validate every keystroke (ADR 0003).
* Bad, because the derived field is visually editable; focusing it and typing simply makes it the new source,
  which is the intended behaviour but must be documented in the component.
* Follow-up: none.

### Confirmation

`tests/converter.test.tsx` covers AC-1, AC-2, AC-4..AC-10 and AC-13 with React Testing Library + user-event;
AC-10 asserts both textboxes are reachable by accessible name and carry `inputmode="decimal"`.

## Pros and Cons of the Options

### A. Two linked text fields, last-edited source

* Good, because both directions are always visible and live.
* Good, because error state is fully under app control and testable.
* Bad, because a naive two-state implementation could loop; mitigated by the single `{ source, raw }` state.

### B. One field + toggle + Convert button

* Good, because simplest state and an explicit submit event for validation.
* Bad, because an extra click per direction change and an extra click per conversion contradict "live";
  rejected because the PRD puts a Convert button and direction toggle out of scope.

### C. `type="number" step="any"`

* Good, because native numeric keypad with no extra attributes.
* Bad, because browsers drop invalid characters silently (no message to assert), scroll-wheel changes values,
  and screen-reader/Dragon issues are documented by GOV.UK; rejected because AC-6 cannot be observed when the
  browser swallows `abc`.

## More Information

* Revisit if: negative distances or locale decimal separators enter scope (GOV.UK then recommends plain text
  without `inputmode="decimal"`, and the schema would need locale handling).
* Learn more: GOV.UK "why we changed the input type for numbers" · sources checked (search summaries,
  2026-12-12): MDN `inputmode`, MDN `<input type="number">`, GOV.UK Design System text input.
