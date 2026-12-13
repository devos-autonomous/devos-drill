---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: rejected # withdrawn at design gate round 1 (not an ADR); number not reused
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261213-0311-a-one-page-app-that/research.md` (O3)
informed: implementer and test-engineer of `docs/tasks/km-mi-converter`
---

# Convert with two linked fields driven by a single-source state, not a direction toggle or a submit button

Withdrawn at design gate round 1; rationale folded into `docs/design/km-mi-converter.md` § Components ›
Decisions recorded here. Not an ADR (reversible in one PR). The file is kept so the number is not reused.

## Context and Problem Statement

The converter must go "kilometres to miles and back" on one page (`docs/prd/km-mi-converter.md`). The
interaction model decides the component's state shape, which field may show an error, and how the
acceptance items AC-11 (editing a derived value) and AC-12 (switching fields clears the other error) can
be satisfied without special cases. Which model do we build?

## Decision Drivers

* Zero extra controls for a result that is trivially computable on every keystroke.
* Exactly one field can be wrong at a time (ARIA21: errors after validation of what the visitor typed).
* The derived value must be editable in place and re-parseable (AC-11), and errors must not linger on a
  field the visitor is no longer editing (AC-12).
* Testability: the state must be inspectable through the DOM alone (RTL, Playwright).

## Considered Options

* A. Two linked fields (km, mi); state = `{ source: Unit, raw: string }`; everything else derived.
* B. One value field + a direction toggle + a read-only result.
* C. A form with a Convert button.

## Decision Outcome

Chosen option: "A. Two linked fields with single-source state", because it needs no extra control, the
"only the source can carry an error" rule falls out of the state shape, and AC-11/AC-12 are satisfied by
construction (editing the derived field swaps the roles and the previous source's error disappears).

### Consequences

* Good, because the component holds two values and no synchronisation logic; no effect hooks are needed.
* Good, because both directions share one code path (`convert(value, source)`), so one set of tests
  covers both.
* Bad, because validation runs on every keystroke, so a lone `-` or `.` shows the format error for a
  moment; accepted for a two-field page.
* Follow-up: none; revisit the per-keystroke error if the friction log flags it.

### Confirmation

`tests/app/converter.test.tsx` asserts AC-11 (append a digit to the derived field, no error, other field
updates) and AC-12 (error cleared when the other field is edited); the design doc's Data model section is
the reviewer checklist item for the state shape.

## Pros and Cons of the Options

### A. Two linked fields, single-source state

* Good, because "and back" is literal: type in either field.
* Good, because the state is minimal and DOM-observable.
* Neutral, because the derived field is a normal text input (it must be, so the visitor can edit it).
* Bad, because transient errors appear mid-typing.

### B. Value field + direction toggle

* Good, because direction is explicit in tests.
* Bad, because it adds a control and a read-only result the visitor cannot refine. Rejected because the
  extra control buys nothing for two units.

### C. Form with a Convert button

* Good, because `aria-invalid` naturally appears only after submission.
* Bad, because it adds a step to an instant computation and breaks "updates the other live" (PRD goal).
  Rejected because the PRD requires live conversion.

## More Information

* Revisit if: a third unit is added (then a unit picker per field is likely better than N linked fields)
  or users report the mid-typing error flash.
* Learn more: "derived state vs stored state" in React · sources checked: Next.js server/client boundary
  guide, WCAG ARIA21 (via the research notes, 2026-12-13).
