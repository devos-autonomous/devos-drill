---
status: proposed
date: 2026-12-12
decision-makers: Caleb (+ AI: Claude Fable 5.1, auto-dev ad-20261212-1940)
consulted: docs/auto-dev/ad-20261212-1940-a-one-page-app-that/research.md (F9, O2)
informed: implementer of task 002
---

# Validate the distance with a Zod `z.number()` schema applied after a hand-written string pre-parse

## Context

CLAUDE.md requires every boundary to be validated with Zod. The only boundary here is the raw string
from the text field (ADR-0001). The PRD fixes an ordered error contract: trim → `E_EMPTY` → syntax
`^[+-]?(\d+\.?\d*|\.\d+)$` → `E_NAN` → negative → `E_NEGATIVE` → `> 1e12` → `E_TOO_LARGE`, with `-0`
normalised to `+0` (AC-9). Zod 4's `z.coerce.number()` runs `Number()` first, which turns `""` into
`0` (silently valid) and accepts `1e3`, `Infinity`-like forms and whitespace that the PRD classifies
as `E_NAN` (research F9).

## Options

1. **String pre-parse (trim, empty, regex, `Number()`), then `distanceSchema = z.number().nonnegative().max(1e12)` via `safeParse`, in `src/lib/convert.ts`.**
   Matches the Zod convention, keeps one schema that both the component and the unit tests use, and
   gives exact control of the error order. Cost: two steps instead of one.
2. **`z.coerce.number()` on the raw string with refinements.** One schema. Rejected: `""` → `0`
   passes, exponent and `Infinity` strings are accepted by `Number()`, and the error order cannot be
   made to match AC-9 without re-implementing the pre-parse inside refinements.
3. **Hand-rolled `parseDistance` returning a discriminated union, no Zod.** Smallest bundle. Rejected:
   diverges from the project convention; reviewers would ask for Zod; the numeric range rules are
   exactly what a schema expresses well.
4. **React Hook Form + `zodResolver`.** Scales to many fields. Rejected: one field, one button; an
   extra dependency and abstraction layer for no gain.

## Decision

Option 1. `parseDistance(raw)` performs the string stages and maps Zod issues (`too_small` →
`E_NEGATIVE`, `too_big` → `E_TOO_LARGE`) to the typed result `{ ok, value } | { ok, code, message }`.
The negative check is guaranteed to precede the size check (either by declaring `.nonnegative()` before
`.max()` and asserting the first issue, or by an explicit sign check before `safeParse`), so
`-1000000000001` is `E_NEGATIVE`. The schema never sees a string.

## Consequences

- Good: AC-9's thirteen cases are pure unit tests with no DOM; the UI calls one function and renders
  `message`; messages live in one `PARSE_MESSAGES` map used by UI and tests.
- Bad: two validation stages to keep in sync (regex then schema); a reviewer must read both to know
  what is accepted.
- Confirmation: `tests/lib/convert.test.ts` covers every AC-9 input; ESLint flat config plus a grep in
  review for `z.coerce` (must not appear).
- Revisit if: the parser must accept locale decimal separators or exponent notation, in which case
  the regex stage grows and the schema stays.
