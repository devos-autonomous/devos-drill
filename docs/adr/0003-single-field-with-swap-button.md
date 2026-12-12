---
status: proposed
date: 2026-12-12
decision-makers: Caleb (+ AI: Claude Fable 5.1, auto-dev ad-20261212-1940)
consulted: docs/auto-dev/ad-20261212-1940-a-one-page-app-that/research.md (F11, O3)
informed: implementer of task 002
---

# One distance field plus a Swap button, not two linked fields

## Context

The page must convert in both directions. Two UI shapes are common: a single input with a direction
control, or two inputs (km and mi) that rewrite each other. The PRD's acceptance items (AC-3, AC-12)
require exactly one textbox, exactly one button named "Swap", a visible direction text that doubles as
the button's accessible description, and one `role="status"` result.

## Options

1. **Single field + Swap button + direction text (`km → mi` / `mi → km`).** One source of truth, one
   validated string, one result region, simplest state (`{ raw, direction }`). Cost: converting the
   other way needs a click.
2. **Two linked fields that update each other.** Familiar "currency converter" feel. Rejected: two
   sources of truth; typing in one rewrites the other with a rounded/floating-point echo (research
   F11), which then re-parses and drifts; both fields need validation and error regions; doubles the
   component tests and makes AC-12's "exactly one textbox" impossible.
3. **Single field + a separate `<select>`/radio direction control.** Explicit direction. Rejected:
   PRD says "no other direction control"; a select adds a second interactive element to label,
   describe and test for no functional gain over Swap.

## Decision

Option 1. State is `{ raw: string; direction: "km→mi" | "mi→km" }`; Swap flips `direction` only and
the result is re-derived from the unchanged `raw` (AC-3). The direction text element has a fixed id
and is referenced by the Swap button's `aria-describedby`, so screen readers hear "Swap, km → mi".

## Consequences

- Good: minimal state, no feedback loops, each AC is a few lines of Testing Library; the direction is
  announced to assistive tech without extra live regions.
- Bad: reverse conversion costs one click; power users cannot type into either unit.
- Confirmation: `tests/components/converter.test.tsx` asserts one textbox, one "Swap" button with
  accessible description `km → mi` at load and `mi → km` after a click (AC-3, AC-12).
- Revisit if: user feedback asks for editing both units, or more than two units are added (then a
  from/to pair of selects replaces Swap).
