# System design: Kilometres ⇄ miles converter (one page)

Date: 2026-12-13 · PRD: `docs/prd/km-miles-converter.md` · Acceptance: `docs/tasks/km-miles-converter/acceptance.json`
Research: `docs/auto-dev/ad-20261212-2353-a-one-page-app-that/research.md`
ADRs: `docs/adr/0001-default-next-build-on-netlify.md`, `docs/adr/0002-two-linked-fields-last-edited-source.md`,
`docs/adr/0003-validate-raw-string-with-ordered-zod-schema.md`, `docs/adr/0004-fixed-en-us-number-formatting.md`

## Requirements

Functional (each maps to an acceptance item):

| Need | AC |
|---|---|
| Live two-way conversion at `/`; edit either field, the other updates on every keystroke, no submit | AC-1, AC-2, AC-4 |
| Exact factor `1 mi = 1.609344 km`; km→mi divides, mi→km multiplies by the same constant; unrounded numbers from the lib; stable round-trip | AC-3 |
| Validation of the raw string in a fixed order: empty → negative → format → max (`1,000,000,000`), each with its exact message | AC-5, AC-6, AC-7, AC-8, AC-14 |
| Error binding: invalid source ⇒ derived field emptied, source `aria-invalid="true"`, `aria-describedby` → element whose text is the message; valid ⇒ no message element and no `aria-invalid="true"` anywhere | AC-5..AC-9, AC-13 |
| Trailing `.` (`2.`) is valid and converts as the integer; no debounce | AC-9 |
| Editing the other field makes it the source and clears the previous field's error | AC-13 |
| Accessible names `Kilometres` / `Miles`, `inputmode="decimal"`, exactly one `h1` | AC-10 |
| Display through one `Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })` | AC-1, AC-2, AC-9, AC-13 |

Non-functional:

- Toolchain must satisfy the pre-wired CI unchanged: `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build`, `.next` artifact, `pnpm test:e2e -- --project=chromium --grep @smoke` with `BASE_URL` (AC-11, AC-12).
- `"test": "vitest run"`; `@vitest/coverage-v8` pinned to the same version as `vitest`; ESLint rule `@typescript-eslint/no-explicit-any: error` (AC-12).
- Pure client page: no server actions, route handlers, database, auth, env vars, persistence or analytics (PRD non-goals). Nothing is stored; no PII surface exists.
- Versions resolved with `pnpm view <pkg> version` at build time (research R2); Node stays `.nvmrc` = 22 — if jsdom needs Node > 22, pin an older jsdom rather than bump Node without an ADR (R6).
- Delivery: one branch `feature/001-km-miles-converter`, one PR labelled `large-pr-approved` (bootstrap exceeds 400 lines), with a `CHANGELOG.md` `[Unreleased]` entry.

Out of scope: other units, locale input/output, static export, direction toggle/Convert button, `type="number"`, history, workflow/deploy changes.

## Capacity estimates

There is no backend and no state outside one browser tab: one statically prerendered HTML page plus the Next.js client runtime and roughly 2–3 KB of feature code (component, two lib modules, Zod subset). Each keystroke does one regex pass, one `Number()` parse, one multiply/divide and one `Intl.NumberFormat.format` — microseconds, so no debouncing is needed (PRD). Values are bounded to `[0, 1e9]`, so the largest derived value is `1e9 mi → 1,609,344,000 km`, well inside safe-integer range and never shown in exponent form. Hosting load is static-asset CDN traffic on Netlify; no capacity planning applies.

## APIs

No HTTP routes, server actions or webhooks. The contracts are module exports in `src/lib/`, which the component, the unit tests and (indirectly) the E2E test share.

### `src/lib/convert.ts` (pure, no imports)

| Export | Signature | Contract |
|---|---|---|
| `KM_PER_MILE` | `1.609344` (as `const`) | The only conversion constant; no reciprocal is ever stored. |
| `milesToKm` | `(miles: number) => number` | `miles * KM_PER_MILE`, unrounded. |
| `kmToMiles` | `(km: number) => number` | `km / KM_PER_MILE`, unrounded. `kmToMiles(1.609344) === 1` exactly (IEEE `x / x`). |

### `src/lib/distance-schema.ts` (Zod 4)

| Export | Shape | Contract |
|---|---|---|
| `distanceSchema` | `ZodType<number, string>` — input is the raw `string`, output is `number` | Trims, then applies in order: (1) empty → `Enter a distance.`; (2) matches `^-(\d+(\.\d*)?|\.\d+)$` → `Distance cannot be negative.`; (3) does not match `^(\d+(\.\d*)?|\.\d+)$` → `Enter a number using digits and an optional decimal point.`; (4) `Number(trimmed) > 1_000_000_000` → `Distance must be 1,000,000,000 or less.`. On success the output is `Number(trimmed)`. Exactly one issue is reported, so the UI reads `error.issues[0].message`. |
| `MAX_DISTANCE` | `1_000_000_000` | Shared by the schema and the message; single source for the limit. |
| `DISTANCE_MESSAGES` | `{ empty, negative, format, max }` string constants | Tests import the constants rather than retyping strings (the acceptance strings are the values). |

Implementation note (not a contract): build this as `z.string().transform(s => s.trim()).superRefine(...)` (or a `z.string()` pipeline with `.check()` in Zod 4) so the four checks run in order and `ctx.addIssue` + early return guarantee a single issue. `z.coerce.number()` is explicitly not used — see ADR 0003.

### `src/lib/format-distance.ts`

| Export | Signature | Contract |
|---|---|---|
| `formatDistance` | `(value: number) => string` | Wraps one module-level `Intl.NumberFormat('en-US', { maximumFractionDigits: 6, useGrouping: false })`. `10 → "6.213712"` after conversion, `0 → "0"`. `useGrouping: false` is a design refinement to the PRD: without it `1e9 km` would render as `621,371,192.237334`, and a visitor who then edits that derived field would immediately hit the format error because of the commas (the PRD rejects `1,5`). No acceptance string contains a grouping separator, so every AC value is unchanged — see ADR 0004. |

### Component contract (`src/app/_components/Converter.tsx`, Client Component)

Observable DOM contract (what the RTL and Playwright tests assert):

- `<h1>` naming the converter — exactly one on the page.
- Two `<input type="text" inputMode="decimal" autoComplete="off" spellCheck={false}>`, each with a `<label for>` giving the accessible names `Kilometres` and `Miles`.
- When the source field is invalid: that input has `aria-invalid="true"` and `aria-describedby="<id>"`, and `<p id="<id>">` contains exactly the message; the other field's value is `""`.
- When valid or untouched: no message element in the DOM; `aria-invalid` absent (or `"false"`) and `aria-describedby` absent on both inputs.

## Data model

None. There is no database, storage, cookie or URL state; the only state is in-memory React state inside `Converter`:

```
{ source: 'km' | 'mi' | null, raw: string }
```

`source === null` is the initial, untouched state (both fields empty, no error — AC-1/AC-2 "given both fields empty"). Everything else is derived on render, never stored: `parsed = distanceSchema.safeParse(raw)`, `derivedText = parsed.success ? formatDistance(convert(parsed.data)) : ""`, `message = parsed.success ? null : parsed.error.issues[0].message`. Holding only one raw string makes the "last-edited field is the source of truth" rule structural: there is no second value to drift or loop.

## Components

```mermaid
flowchart LR
  subgraph Browser
    P[src/app/page.tsx\nServer Component: metadata + h1 shell] --> C[Converter.tsx\n'use client': state {source, raw}]
    C --> S[distance-schema.ts\nsafeParse(raw)]
    C --> K[convert.ts\nkmToMiles / milesToKm]
    C --> F[format-distance.ts\nformatDistance]
  end
  subgraph Tests
    U[tests/*.test.ts(x)\nVitest + jsdom + RTL + user-event] --> S
    U --> K
    U --> F
    U --> C
    E[e2e/smoke.spec.ts @smoke\nPlaywright chromium] --> P
  end
```

Files the implementer creates (all under the `CLAUDE.md` layout):

| Path | Role |
|---|---|
| `src/app/layout.tsx`, `src/app/page.tsx` | Root layout (`lang="en"`, metadata title) and the `/` page: renders the `h1` and `<Converter />`. Server Components; no data fetching. |
| `src/app/_components/Converter.tsx` | The only Client Component. Owns `{ source, raw }`; renders two labelled inputs, derives the other value and the error message; wires `aria-invalid` / `aria-describedby`. |
| `src/lib/convert.ts` | Pure conversion (above). |
| `src/lib/distance-schema.ts` | Zod 4 schema, limit and message constants (above). |
| `src/lib/format-distance.ts` | Single `Intl.NumberFormat` instance (above). |
| `tests/convert.test.ts` | AC-3. |
| `tests/distance-schema.test.ts` | AC-14 (table-driven over the twelve inputs). |
| `tests/converter.test.tsx` | AC-1, AC-2, AC-4..AC-10, AC-13 with `userEvent.setup()`; AC-9 uses one `user.type` call per keystroke. |
| `tests/lint-config.test.ts` | AC-12's lint clause: uses ESLint's Node API (`new ESLint().lintText(': any' snippet, { filePath: 'src/x.ts' })`) and asserts a `@typescript-eslint/no-explicit-any` error; also asserts `package.json` `scripts.test === "vitest run"` and that `vitest` and `@vitest/coverage-v8` declare the same version. |
| `e2e/smoke.spec.ts` | AC-11: `test('converts 10 km to miles', { tag: '@smoke' }, …)` — open `/`, fill `Kilometres` with `10`, expect `Miles` to have value `6.213712`. |
| `playwright.config.ts` | Project `chromium`; `use.baseURL = process.env.BASE_URL ?? 'http://localhost:3000'`; `webServer` (`pnpm dev` or `pnpm start`, `reuseExistingServer: !process.env.CI`) only when `BASE_URL` is unset. |
| `vitest.config.mts` | `environment: 'jsdom'`, plugins `react()` + `tsconfigPaths()`, `include: ['tests/**/*.test.{ts,tsx}']` (exclude `e2e/`), coverage provider `v8`. |
| `eslint.config.*`, `tsconfig.json`, `next.config.ts`, `package.json`, `pnpm-lock.yaml` | Scaffold: strict TS, `@typescript-eslint/no-explicit-any: error`, `"test": "vitest run"`, `"test:e2e": "playwright test"`. |
| `README.md`, `docs/architecture.md`, `docs/runbook.md`, `CHANGELOG.md`, `docs/learning/…` | Documentation the definition of done requires; architecture gets the Overview/Contracts entries from this design (Data model: none). |

Event flow per keystroke: `onChange` on either input → `setState({ source: thatField, raw: event.target.value })` → re-render computes parse/convert/format → DOM updates. There is no effect, no second state variable, and no debounce, so the sequence in AC-9 (`2` → `2.` → `2.5`) renders `1.242742`, `1.242742`, `1.553428` synchronously.

Trust boundary: the raw input string is the only untrusted data; it is validated by `distanceSchema` before any arithmetic (the "Zod at every boundary" rule applied to the form boundary). Nothing leaves the browser.

## Failure modes

| Failure | Effect | Handling / mitigation |
|---|---|---|
| Invalid, empty or oversized input | Visitor would act on a wrong or silently-coerced value | Ordered schema returns one specific message; derived field cleared; `aria-invalid`/`aria-describedby` announce it (AC-5..AC-8). Empty is rejected *before* any `Number()` call so `""` can never become `0` (research F5). |
| `-0`, `-`, `+5`, `1e3`, `1,5`, `Infinity`, `NaN` | Would parse "successfully" with `Number()` or `z.coerce.number()` | Whitelist regex in step 3 rejects anything that is not digits with an optional single `.`; negatives are caught by step 2 first for the better message. |
| Trailing `.` while typing (`2.`) | A strict regex would flash an error on every decimal being typed | `\d+(\.\d*)?` accepts it; `Number("2.") === 2` (AC-9). |
| Feedback loop between two linked fields | Infinite re-render / drifting values | Single `{ source, raw }` state; the derived field is computed, never written back into state. |
| Derived value re-edited by the visitor | Formatted text containing `,` would fail step 3 | `useGrouping: false` in the formatter (ADR 0004); the formatted string is always valid schema input. |
| Very small values (e.g. `0.0000001 km`) | Formatter rounds to `0` | Accepted: PRD fixes 6 fraction digits; lib still returns the unrounded number. |
| Floating-point drift on round-trip | `km→mi→km` ≠ input | Single exact constant, multiply/divide only; AC-3 asserts within `1e-9` and exact for `1 ↔ 1.609344`. |
| Hydration mismatch | Console error, flaky E2E | Initial render has `source: null` and no formatter output, so server and client markup are identical; `Intl` runs only after an edit. |
| `pnpm test` enters watch mode in CI | CI hangs | Script is `vitest run`; `tests/lint-config.test.ts` asserts it. |
| `--coverage` fails | CI red | `@vitest/coverage-v8` pinned to the `vitest` version; asserted by the same test. |
| jsdom requires Node > 22 (R6) | Unit tests fail under `.nvmrc` | Pin the newest jsdom whose `engines` accepts Node 22; do not bump `.nvmrc` without an ADR. |
| `user-event` 14.6.2/14.6.3 hang with React 19.2 (R7) | RTL tests time out | Check the issue at install time; pin 14.6.1 if it reproduces. |
| Playwright tries to boot a local server in CI preview | E2E fails against the preview URL | `webServer` omitted when `BASE_URL` is set (AC-11). |
| Netlify "Server requires Node 24" note (R4) | First deploy fails | Owner-handled at deploy; out of this task's scope and not changeable from an agent (Gate 4). |

## Scaling path

Nothing in this change needs to scale: the page is static, stateless and CDN-served. If the product grows, the seams are already in place: additional units become more pure functions in `src/lib/convert.ts` and a unit selector in the component; locale input would be a second schema or a preprocess step in front of `distanceSchema`; shareable state would move `{ source, raw }` into the URL search params; a server-side API would reuse `distanceSchema` as the request-body schema. Static export (`output: 'export'`) remains available as an artifact-size optimisation if the deploy pipeline is ever changed by the owner (ADR 0001 lists the condition to revisit).
