# PRD: One-page kilometre ⇄ mile converter

Class: feature · Owner: auto-dev `ad-20261213-0646` · Status: Draft
Research: `docs/auto-dev/ad-20261213-0646-a-one-page-app-that/research.md`

## Problem
The repository is a bare Dev OS template: no `package.json`, `src/`, `tests/` or `e2e/`, yet `ci.yml` already calls
`pnpm typecheck|lint|test -- --coverage|build` and `pnpm test:e2e -- --grep @smoke`. A user who wants to convert a
distance between kilometres and miles has nothing to open, and the pipeline has nothing to verify. The first feature
must therefore bootstrap the Next.js 16 app skeleton *and* ship a single page that converts km → mi and mi → km with
validated input, deterministic rounding and tests at unit, component and browser level.

## Goals
- One page at `/` with two linked fields, **Kilometres** and **Miles**; typing in either fills the other live.
- Exact constant `KM_PER_MILE = 1.609344` as the single source of truth in `src/lib/convert.ts`; numeric results are
  unrounded, display is rounded to ≤ 3 fraction digits.
- Every input is parsed by one shared Zod schema (`parseDistance`) used by the component and the tests; errors are
  announced per WCAG 3.3.1 / ARIA21 (`aria-invalid`, `aria-describedby`, `role="alert"`).
- `ci / verify` and the `@smoke` Playwright run are green on Node 22 (`.nvmrc` unchanged; Vitest 4 + jsdom 30).

## Non-goals
- Other units, unit history, persistence, sharing links, a server action or API route for the arithmetic.
- Tailwind, design brief, Sentry/PostHog, analytics, i18n beyond accepting `,` as a decimal separator.
- Changing `deploy.yml`, `netlify.toml` or the Node version (known pipeline gaps stay flagged in research Risks).

## Users & stories
As a visitor, I want to type a distance in km or mi and immediately see it in the other unit, with a clear message
when my input is not a usable number, so that I never have to guess what the app did with what I typed.

### Acceptance
IDs map to `docs/tasks/km-mile-converter/acceptance.json`. Display rule used below: `halfExpand`, at most 3 fraction
digits, no trailing zeros, no grouping separators, `.` decimal.

- **AC-1** Given the app is running, When `/` is opened, Then a level-1 heading and two text fields labelled
  "Kilometres" and "Miles" (role `textbox`, `inputmode="decimal"`) render, both empty, with no error shown.
- **AC-2** Given `src/lib/convert.ts`, When `milesToKm(1)` and `kmToMiles(1)` are called, Then they return exactly
  `1.609344` and ≈ `0.621371192237334` (within 1e-9), `milesToKm(kmToMiles(x))` ≈ `x` for x ∈ {0, 5, 26.2, 1e6},
  and `1.609344` is the only conversion constant in `src/` (no `0.621371…` literal).
- **AC-3** Given the page, When "5" is typed into Kilometres, Then Miles shows "3.107"; typing "0" shows "0".
- **AC-4** Given the page, When "26.2" is typed into Miles, Then Kilometres shows "42.165" (42.1648128 rounded);
  "10" shows "16.093".
- **AC-5** Given the page, When "1.609344" is typed into Kilometres, Then Miles shows "1" (trailing zeros dropped);
  "100000" shows "62137.119" (no grouping); "0.5" shows "0.311".
- **AC-6** Given a field holds a value, When it is cleared or contains only whitespace, Then the other field is
  cleared, no error is shown, and neither field has `aria-invalid="true"`.
- **AC-7** Given the page, When "abc", "1e3", "1.2.3" or "--1" is typed into either field, Then that field has
  `aria-invalid="true"`, is `aria-describedby` an element with `role="alert"` whose text is
  "Enter a number, for example 12.5", and the other field is cleared.
- **AC-8** Given the page, When "-3" is typed into either field, Then the alert reads "Enter 0 or a positive number"
  and the other field is cleared.
- **AC-9** Given the page, When "1000000000001" is typed into either field, Then the alert reads
  "Enter a number no larger than 1,000,000,000,000" and the other field is cleared; "1000000000000" is accepted.
- **AC-10** Given the page, When "1,5" is typed into Kilometres, Then Miles shows "0.932" (one `,` and no `.` is a
  decimal separator); "1,000.5" and "1,0,0" produce the AC-7 message.
- **AC-11** Given a field shows the AC-7 error, When the text is corrected to "5", Then the alert disappears,
  `aria-invalid` is no longer `"true"` and the other field shows the converted value.
- **AC-12** (authorization slot: not applicable, no user data) Given the page in a browser, When a value is converted,
  Then no network request other than the page and its static assets is made, and no cookie or storage entry is
  written; `src/` contains no `'use server'` module and no `src/app/api/` route.
- **AC-13** Given a clean checkout on Node 22, When `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint &&
  pnpm test -- --coverage && pnpm build` runs, Then every command exits 0; and `pnpm test:e2e -- --grep @smoke`
  runs at least one `@smoke` test that opens `/`, types "5" into Kilometres and sees "3.107" in Miles.

## Success metric
`ci / verify` and `e2e-preview` green on the PR; no metric event (no analytics in scope).

## Constraints
- Stack per `CLAUDE.md`: Next.js 16 App Router, TypeScript strict (`unknown` + guards, no `any`), Zod 4, pnpm with
  `"packageManager"` pinned, ESLint flat config (`next lint` is gone), Vitest + RTL, Playwright `@smoke`.
- `page.tsx` stays a Server Component; the converter is a `'use client'` component. The derived field is computed from
  the source field's parsed number only — never re-parsed from its own rounded display.
- Playwright `baseURL = process.env.BASE_URL ?? 'http://localhost:3000'`; `webServer` only when `BASE_URL` is unset.
- Size: split into two tasks (001 skeleton + scripts + configs, 002 converter + tests) so each PR is ≤ 400 lines.
- Synthetic data only; the app stores no personal data, so PII review is "not applicable".

## Open questions
- None blocking. Implementer must open the cited official pages (Next.js Vitest guide, ESLint config, pnpm/action-setup
  README) before writing config files — research findings were paraphrased from search results.
