# Linked km/mi inputs with single-source state

Date: 2026-12-13 · Related ADRs: docs/decisions/0002-validate-raw-string-with-zod-fixed-number-policy.md · PR: (T-3)

## 1. Problem
Visitors type a distance into either a Kilometres or a Miles field and expect the other one to update
as they type. Invalid input should show an accessible error on the field they typed in, never on the
other one, and the result has to be announced to screen readers. Output must not depend on the
browser locale, because the visitor may then edit the derived value.

## 2. Design and why
The component keeps two pieces of state: `source` (the field last edited) and `raw` (exactly what
was typed there). Everything else is derived on render: `parseDistance(raw)` → converted number →
`formatDistance` for the other field and the `role="status"` text. Editing a field sets
`source` to it and `raw` to its text, so the derived field becomes the source when touched.

```mermaid
flowchart LR
  A[onChange field X] --> B["setSource(X), setRaw(text)"]
  B --> C[parseDistance raw]
  C -->|ok| D[convert + formatDistance → other field + status]
  C -->|error| E[aria-invalid + aria-describedby on X only]
  C -->|empty| F[everything blank, no error]
```

## 3. Alternatives and trade-offs
| Option | Pros | Cons | Why not chosen |
|---|---|---|---|
| Single source `{source, raw}` | No sync effects; errors only on the source; switching fields clears old errors for free | A lone `-` or `.` flashes the format error for one keystroke | (chosen) |
| Two independent `useState` strings + `useEffect` sync | Familiar | Effect loops, stale errors on the other field, double renders | AC-12 would need extra clearing logic |
| Value field + direction toggle / Convert button | Simple validation | "And back" needs a second control; not live | Weaker UX |

## 4. Concepts and patterns
- **Derived state over synchronised state**: store the minimum (`source`, `raw`) and compute the rest
  (`src/app/converter.tsx`).
- **ARIA21 error pattern**: `aria-invalid="true"` plus `aria-describedby` pointing at the message,
  rendered only when a non-empty value fails (`src/app/converter.tsx`).
- **Polite live region that exists before it changes**: the `role="status"` element is always rendered
  with empty text so the first result is announced.
- **Locale-pinned formatting**: one `Intl.NumberFormat('en-US', { useGrouping: false })` makes derived
  values re-parseable by the same regex (`src/lib/convert.ts`).

## 5. Pitfalls avoided
- Using `z.coerce.number()` would turn `""` into `0`; parsing the raw string keeps blank = no error.
- `toLocaleString()` in a `de-DE` browser writes `1.609,344`, which the parser would reject when the
  visitor edits it (AC-11, covered by the de-DE Playwright test).
- Vitest runs with `globals: false`, so React Testing Library cannot auto-register `cleanup`; the
  component test calls `afterEach(cleanup)` or renders leak between tests.

## 6. Explain it in an interview (60 seconds)
Two linked inputs are one value seen in two units, so I store which field the user owns and its raw
text, and derive the other field, the status line and any error on render. Validation is a Zod schema
over the trimmed string with fixed messages; formatting is a single en-US formatter so output is always
valid input. The trade-off is a brief error flash on partial input like `-`. At 10x units I would move
to a unit picker per field and a factor table rather than N linked inputs.

## 7. Practice
**System design question:** How would you add a third and fourth unit without N² conversion functions?

**Implementation question:** How would you debounce the error message (not the conversion) so typing
`-` before a digit does not flash an error, without reintroducing synchronisation effects?

## 8. Go deeper
- WAI technique ARIA21 (using `aria-invalid` to indicate errors) and ARIA19 (`role="status"` live regions).
- React docs, "Choosing the state structure" → "Avoid redundant state".
