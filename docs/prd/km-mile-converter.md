# PRD: Kilometre ↔ mile converter (one page)

Class: feature · Owner: auto-dev `ad-20261213-0129-a-one-page-app-that` · Status: Draft
Research: `docs/auto-dev/ad-20261213-0129-a-one-page-app-that/research.md`

## Problem
The repository is an empty Dev OS template: no app, no tests, and a CI contract (`ci.yml`: Node 22, pnpm,
`typecheck`/`lint`/`test --coverage`/`build`, `.next` artifact, Playwright `@smoke` with `BASE_URL`) that
nothing satisfies yet. A user wants a single page that converts a distance between kilometres and miles
in both directions, rejects bad input with a clear message, and is covered by tests.

## Goals
- One route (`/`) with one distance input, a direction selector (km → mi, mi → km) and a live result.
- Exact international mile (`1 mi = 1.609344 km`, NIST SP 811 B.9); one constant, no rounded reciprocal.
- Strict, locale-independent validation at the boundary with Zod; every invalid state has text feedback
  that satisfies WCAG 3.3.1 (`aria-invalid` + `aria-describedby` + live region).
- Pure conversion/validation module (`src/lib/convert.ts`) unit-tested; the page component tested with
  Vitest + React Testing Library; one Playwright `@smoke` test; `pnpm typecheck && pnpm lint && pnpm test && pnpm build` green.

## Non-goals
- Decimal-comma input (`1,5`), thousands separators, or locale-aware parsing: rejected as "Enter a number".
- Other units, unit auto-detection, history, persistence, sharing links, server actions, auth, analytics.
- Changing `ci.yml`/`deploy.yml` (no static export; the Netlify Next.js adapter path is kept).

## Users & stories
As a visitor, I want to type a distance and pick a direction so that I immediately see the converted value.
As a visitor who mistypes, I want to be told in words what is wrong so that I can fix it (also with a screen reader).

### Acceptance
Display rule for all results: `Intl.NumberFormat('en-US', { maximumFractionDigits: 4 })` + unit suffix (`mi`/`km`).
Error rule: the input gets `aria-invalid="true"` and `aria-describedby` pointing at the message element; the result is empty.

- **AC-1** (km → mi)
  - Given the page at `/` with direction "Kilometres to miles" (default)
  - When the user types `10` into the "Distance" input
  - Then the result (`<output>`, role `status`) reads `6.2137 mi` with no submit button pressed
- **AC-2** (mi → km)
  - Given the page with direction "Miles to kilometres" selected
  - When the user types `10`
  - Then the result reads `16.0934 km`
- **AC-3** (switching direction re-converts)
  - Given `10` entered with direction km → mi showing `6.2137 mi`
  - When the user selects "Miles to kilometres"
  - Then the result reads `16.0934 km` without re-typing
- **AC-4** (exact factor and round trip)
  - Given the pure functions `kmToMiles` and `milesToKm` in `src/lib/convert.ts`
  - When called with `1`, `0.1`, `42.195`, `1e6` and `1e15`
  - Then `milesToKm(1) === 1.609344` and `|milesToKm(kmToMiles(x)) − x| ≤ 1e-12 · x` for every `x`
- **AC-5** (emptied after editing; the untouched empty state is AC-10)
  - Given the page with `10` typed into the "Distance" input
  - When the user clears the input, or replaces its content with whitespace only (`"   "`)
  - Then the message `Enter a distance` is shown and the error rule applies
- **AC-6** (not a number)
  - Given the page
  - When the user types `abc`, `12px`, `1,5` or `NaN`
  - Then the message `Enter a number` is shown and the error rule applies
- **AC-7** (negative)
  - Given the page
  - When the user types `-5`
  - Then the message `Distance cannot be negative` is shown and the error rule applies
- **AC-8** (upper bound is inclusive)
  - Given the page with direction km → mi
  - When the user types `1e15`, then clears and types `1e16`
  - Then the result first reads `621,371,192,237,333.9 mi` with no error (`aria-invalid` absent or `false`); then the
    message `Distance must be 1,000,000,000,000,000 or less` is shown and the error rule applies
- **AC-9** (zero and scientific notation are valid)
  - Given the page with direction km → mi
  - When the user types `0`, then `1e3`
  - Then the result reads `0 mi`, then `621.3712 mi`, and `aria-invalid` is absent or `false`
- **AC-10** (accessible error region)
  - Given the page just loaded with nothing typed
  - When the DOM is inspected
  - Then the message element exists (empty) with `aria-live="polite"` and `aria-atomic="true"`, the input has
    `type="text"` and `inputmode="decimal"`, and `aria-invalid="true"` is not set
- **AC-11** (smoke e2e)
  - Given the built app served at `BASE_URL` (or the Playwright `webServer` when `BASE_URL` is unset)
  - When a Playwright test tagged `@smoke` on project `chromium` opens `/` and types `5`
  - Then the heading "Kilometres ↔ miles" is visible and the result reads `3.1069 mi`

## Success metric
`pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build` exits 0 and `pnpm test:e2e -- --project=chromium --grep @smoke` passes (no analytics in this app).

## Constraints
- Stack: Next.js 16 App Router, TypeScript strict (no `any`), Zod 4, Vitest + RTL (`"test": "vitest run"`),
  Playwright with `baseURL: process.env.BASE_URL ?? 'http://localhost:3000'` and a `chromium` project; pnpm only; Node 22 (`.nvmrc`).
- Validation schema (V1): `z.string().trim()` → non-empty → regex `^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$` →
  `Number` → `z.number().nonnegative().max(1e15)`. Never `z.coerce.number()` or `<input type="number">`.
- State holds the raw number; rounding happens only at display. Never call `toFixed` on unvalidated input.
- Page is a `'use client'` component; no server actions, cookies, env vars or network calls.
- Bootstrapping configs will exceed 400 changed lines: split into a scaffold task and a feature task, or label `large-pr-approved`.
- Synthetic data only; the app stores no personal data.

## Open questions
- None blocking. Pin jsdom/Vitest versions whose `engines` include Node 22.x (research risk).
