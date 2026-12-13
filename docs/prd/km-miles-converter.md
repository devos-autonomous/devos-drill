# PRD: Kilometres ⇄ miles converter (one page)

Class: feature · Owner: auto-dev `ad-20261212-2353` · Status: Draft (round 2)
Research: `docs/auto-dev/ad-20261212-2353-a-one-page-app-that/research.md`

## Problem
The repository is a greenfield Next.js/pnpm scaffold with CI already wired (`pnpm typecheck|lint|test|build`,
Playwright `@smoke`) but no application. Anyone needing a quick, trustworthy km ⇄ mi conversion has nothing to
run. The first feature must be small, fully tested, and prove the pipeline end to end.

## Goals
- One page at `/` that converts kilometres to miles and miles to kilometres, live, in either direction.
- Exact factor `1 mi = 1.609344 km` (NIST, F1); no rounded reciprocal, so round-trips are stable.
- Explicit, accessible validation messages instead of silent coercion (F5, F6).
- Pure domain logic in `src/lib/` with unit tests; a `@smoke` E2E test the existing CI can run.

## Non-goals
- Other units (m, ft, nautical miles), unit auto-detection, history, sharing, persistence, auth, analytics.
- Locale-aware input (`1,5`) or output: input accepts `.` only; output is fixed `en-US` formatting (R9).
- Static export (`output: 'export'`) or any change to `ci.yml` / `deploy.yml` (O1-A chosen).

## Users & stories
As a visitor, I want to type a distance in km **or** mi and see the other unit immediately, so that I can
convert without a calculator. As a visitor who mistypes, I want a clear message saying what is wrong, so that I
do not act on a wrong or empty result.

### Design decisions that the acceptance items depend on
- Two linked text fields, `Kilometres` and `Miles` (`type="text" inputmode="decimal"`). The **last-edited field
  is the source of truth**; the other is derived. Editing a field makes it the source: the other field is
  overwritten with the converted value and any error it carried is cleared (O3-A).
- Error binding (the only form tests accept): when the source value is invalid, the derived field is emptied, the
  source input has `aria-invalid="true"` and its `aria-describedby` references an element whose text is exactly
  the message. When valid, no message element is rendered and `aria-invalid` is not `"true"` on either input.
- `src/lib/convert.ts`: `KM_PER_MILE = 1.609344`, `kmToMiles(km)`, `milesToKm(mi)` returning unrounded numbers.
- `src/lib/distance-schema.ts`: one Zod 4 schema taking the raw string. It trims, then applies these checks **in
  this order**, returning the first failure (the parsed value is `Number(trimmed)` when all pass):
  1. trimmed is empty → `Enter a distance.`
  2. matches `^-(\d+(\.\d*)?|\.\d+)$` → `Distance cannot be negative.` (`-5`, `-0`, `-0.5`, `-2.` all hit this)
  3. does not match `^(\d+(\.\d*)?|\.\d+)$` → `Enter a number using digits and an optional decimal point.`
     (`abc`, `1,5`, `1e3`, `--1`, `-`, `+5`, `.` hit this)
  4. `Number(trimmed) > 1_000_000_000` → `Distance must be 1,000,000,000 or less.`
  A trailing `.` is an incomplete-but-valid value: `2.` passes step 3 and parses as `2` (`Number("2.") === 2`), so
  the derived field shows the integer conversion and no error is announced while a decimal is being typed.
  No debouncing.
- Display: one `Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })`; so `10 km → 6.213712 mi`,
  `1 mi → 1.609344 km`, `0 → 0`.

### Acceptance
Each item is observable and testable; IDs map to `docs/tasks/km-miles-converter/acceptance.json`.
"Shows an error `M` for X" below means exactly the error-binding rule above for input X and message `M`.

- **AC-1** Given the page at `/` is loaded, When the visitor types `10` in Kilometres, Then Miles shows `6.213712` without any submit action and no error is shown.
- **AC-2** Given the page is loaded, When the visitor types `1` in Miles, Then Kilometres shows `1.609344` and no error is shown.
- **AC-3** Given `kmToMiles`/`milesToKm`/`KM_PER_MILE` from `src/lib/convert.ts`, When called with `1`, `0`, `0.5`, `123456.789`, Then `KM_PER_MILE === 1.609344`, `milesToKm(1) === 1.609344`, `kmToMiles(1.609344) === 1`, both return `0` for `0`, and `kmToMiles(milesToKm(x))` is within `1e-9` of `x` for every sample.
- **AC-4** Given the page is loaded, When the visitor types `0` in either field, Then the other field shows `0` and no error is shown.
- **AC-5** Given the visitor has typed `10` in Kilometres (Miles shows `6.213712`), When they clear Kilometres (or enter only whitespace), Then Miles is emptied and Kilometres shows an error `Enter a distance.`.
- **AC-6** Given the page is loaded, When the visitor types `abc`, `1,5`, `1e3` or `--1` in Kilometres, Then Miles is empty and Kilometres shows an error `Enter a number using digits and an optional decimal point.`.
- **AC-7** Given the page is loaded, When the visitor types `-5` in Miles, Then Kilometres is empty and Miles shows an error `Distance cannot be negative.`.
- **AC-8** Given the page is loaded, When the visitor types `1000000001` in Kilometres, Then Miles is empty and Kilometres shows an error `Distance must be 1,000,000,000 or less.`.
- **AC-9** Given Kilometres shows an error after `abc`, When the visitor replaces the value by typing `2`, then `.`, then `5` (one keystroke at a time), Then after `2` Miles shows `1.242742` with no error, after `2.` Miles still shows `1.242742` with no error and no `aria-invalid="true"`, and after `2.5` Miles shows `1.553428`.
- **AC-10** Given the rendered page, When inspected, Then both inputs are reachable by their accessible names `Kilometres` and `Miles`, carry `inputmode="decimal"`, and the page has exactly one `h1` naming the converter.
- **AC-11** Given `playwright.config.ts` defines a project named `chromium`, sets `use.baseURL` from `process.env.BASE_URL` (default `http://localhost:3000`) and omits `webServer` when `BASE_URL` is set, When the Playwright test tagged `@smoke` opens `/`, types `10` in Kilometres and reads Miles, Then it sees `6.213712`, and `pnpm test:e2e -- --project=chromium --grep @smoke` (the command in `ci.yml`) exits 0.
- **AC-12** Given a clean checkout of the feature branch, When `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build` runs, Then every step exits 0, `pnpm test` runs once and terminates (script is `vitest run`), and `pnpm lint` enforces `@typescript-eslint/no-explicit-any: error` (a file in `src/` containing `: any` fails lint).
- **AC-13** Given Kilometres shows an error after `abc`, When the visitor types `5` in Miles, Then Kilometres shows `8.04672`, no error message element is rendered, and Kilometres no longer has `aria-invalid="true"`.
- **AC-14** Given the schema from `src/lib/distance-schema.ts`, When `safeParse` is called with `""`, `"  "`, `"-5"`, `"-0"`, `"abc"`, `"--1"`, `"-"`, `"1e3"`, `"1000000001"`, `"2."`, `".5"`, `" 7 "`, Then the first two fail with `Enter a distance.`; `-5` and `-0` with `Distance cannot be negative.`; `abc`, `--1`, `-`, `1e3` with the format message; `1000000001` with the max message; and `2.`, `.5`, ` 7 ` succeed with `2`, `0.5`, `7`.

## Success metric
`pnpm test -- --coverage` and `pnpm test:e2e -- --project=chromium --grep @smoke` green in CI on the PR;
AC-1..AC-14 each mapped to a passing test.

## Constraints
- Stack per CI: Next.js 16 App Router, TypeScript strict, pnpm only, Node from `.nvmrc`, Zod 4, Vitest + jsdom +
  React Testing Library + user-event (`tests/`), Playwright (`e2e/`, project `chromium`, `@smoke` tag).
- `package.json` scripts: `"test": "vitest run"` (never bare `vitest`); `@vitest/coverage-v8` installed at the
  same version as `vitest` so `pnpm test -- --coverage` works; ESLint with `@typescript-eslint/no-explicit-any`
  set to `error` so `pnpm lint` is the check behind "no `any`".
- Pure client page: no Server Actions, route handlers, database, auth, or env vars (no `.env.example` change).
- Versions come from `pnpm view <pkg> version` at build time, never from the research note (R2); if jsdom
  needs Node > 22, pin an older jsdom rather than bump `.nvmrc` without an ADR (R6).
- Delivery: **one task, one PR** (`feature/001-km-miles-converter`) covering scaffold + converter + tests + docs,
  labelled `large-pr-approved` because bootstrapping exceeds 400 lines (R8). No `skip-changelog`; the PR adds a
  `CHANGELOG.md` `[Unreleased]` entry.
- Synthetic data only; the app stores nothing.

## Out of scope
Server-side conversion, a direction toggle/Convert button, number-type inputs, locale negotiation, debouncing,
theming beyond a readable default, history, deploy or workflow changes.

## Open questions
- None blocking. R4 (Netlify Node 24 note) surfaces only at first deploy and is owner-handled.
