---
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: claude-fable-5-1, auto-dev run ad-20261213-0129-a-one-page-app-that)
---

# One distance input with a direction toggle and a read-only result, not two linked fields

## Context

The idea says "converts kilometres to miles and back". Two UI shapes satisfy it: two editable fields that
update each other, or one input plus a direction choice and a result. The choice decides how much state
and validation logic the page carries and how the accessible error contract (one `aria-describedby`
target, one live region) is wired.

## Options

- **I1 — two linked fields** (edit either, the other updates live). Reads naturally, but needs "which
  field was last edited" state, two validated boundaries with two error regions, and a rule for what the
  other field shows while the edited one is invalid.
- **I2 — one input + direction toggle + `<output>`**. One raw string, one `Direction`, one validation path,
  one error region; switching direction re-derives the result from the same raw value (AC-3). The toggle
  is a `<fieldset>` of two radios (`Kilometres to miles` default, `Miles to kilometres`), which is one tap on
  mobile and queryable by label in RTL and Playwright.

## Decision

I2, as the PRD's acceptance items already assume (AC-3, AC-10 reference a single "Distance" input and one
message element). Radios rather than a `<select>` because both options stay visible, the default is
obvious, and `userEvent.click(getByLabelText('Miles to kilometres'))` is the simplest test interaction.
The result is a native `<output for="distance" role="status">`, empty whenever the input is pristine or invalid.

## Consequences

- Good: component state is three fields (`raw`, `direction`, `touched`) and the result is derived, so
  there is no synchronisation bug class at all.
- Good: a single live region and a single `aria-describedby` target satisfy WCAG 3.3.1 without
  per-field bookkeeping.
- Bad: converting the other way needs one extra click compared with I1; accepted for a one-purpose page.
- Confirmation: `tests/converter.test.tsx` AC-3 (direction switch re-converts without retyping) and AC-10
  (exactly one message element present at load).
- Revisit if: the product adds more units (then a unit `<select>` per side, i.e. a move towards I1, would
  be reconsidered with its own ADR).
