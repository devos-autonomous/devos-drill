# PRD: Kilometres ⇄ miles converter (one page)

Class: feature · Owner: auto-dev `ad-20261212-2353` · Status: Draft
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
- Two linked text fields, `Kilometres` and `Miles` (`type="text" inputmode="decimal"`); the last-edited field
  is the source of truth, the other is derived (O3-A).
- `src/lib/convert.ts`: `KM_PER_MILE = 1.609344`, `kmToMiles(km)`, `milesToKm(mi)` returning unrounded numbers.
- `src/lib/distance-schema.ts`: one Zod 4 schema for the raw string — trim; reject empty; accept only
  `^\d+(\.\d+)?$` or `^\.\d+$`; reject negatives; reject values `> 1_000_000_000` — with these exact messages:
  `Enter a distance.` · `Enter a number using digits and an optional decimal point.` ·
  `Distance cannot be negative.` · `Distance must be 1,000,000,000 or less.`
- Display: one `Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })`; so `10 km → 6.213712 mi`,
  `1 mi → 1.609344 km`, `0 → 0`.

### Acceptance
Each item is observable and testable; IDs map to `docs/tasks/km-miles-converter/acceptance.json`.

- **AC-1** Given the page at `/` is loaded, When the visitor types `10` in Kilometres, Then Miles shows `6.213712` without any submit action.
- **AC-2** Given the page is loaded, When the visitor types `1` in Miles, Then Kilometres shows `1.609344`.
- **AC-3** Given `kmToMiles`/`milesToKm` from `src/lib/convert.ts`, When called with `1`, `0`, `0.5`, `123456.789`, Then `milesToKm(1) === 1.609344`, `kmToMiles(1.609344) === 1`, both return `0` for `0`, and `kmToMiles(milesToKm(x))` is within `1e-9` of `x` for every sample.
- **AC-4** Given the page is loaded, When the visitor types `0` in either field, Then the other field shows `0` and no error is shown.
- **AC-5** Given the visitor has typed `10` in Kilometres (Miles shows `6.213712`), When they clear Kilometres (or enter only whitespace), Then Miles is emptied and the message `Enter a distance.` is shown next to Kilometres.
- **AC-6** Given the page is loaded, When the visitor types `abc`, `1,5`, `1e3` or `--1` in Kilometres, Then Miles is empty, the message `Enter a number using digits and an optional decimal point.` is shown, and the Kilometres input has `aria-invalid="true"` and `aria-describedby` pointing at that message.
- **AC-7** Given the page is loaded, When the visitor types `-5` in Miles, Then Kilometres is empty and the message `Distance cannot be negative.` is shown next to Miles.
- **AC-8** Given the page is loaded, When the visitor types `1000000001` in Kilometres, Then Miles is empty and the message `Distance must be 1,000,000,000 or less.` is shown.
- **AC-9** Given an error is shown for Kilometres, When the visitor corrects the value to `2.5`, Then the message disappears, `aria-invalid` is no longer `true`, and Miles shows `1.553428`.
- **AC-10** Given the rendered page, When inspected, Then both inputs are reachable by their accessible names `Kilometres` and `Miles`, carry `inputmode="decimal"`, and the page has exactly one `h1` naming the converter.
- **AC-11** Given the app is served (local `webServer` or `BASE_URL`), When the Playwright test tagged `@smoke` opens `/`, types `10` in Kilometres and reads Miles, Then it sees `6.213712`, and `pnpm test:e2e --grep @smoke` passes in the `chromium` project.
- **AC-12** Given a clean checkout, When `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build` runs, Then every step exits 0 and `pnpm test` runs once (no watch mode).

## Success metric
`pnpm test` and `pnpm test:e2e --grep @smoke` green in CI on the PR; AC-1..AC-12 each mapped to a passing test.

## Constraints
- Stack per CI: Next.js 16 App Router, TypeScript strict (no `any`), pnpm only, Node from `.nvmrc`, Zod 4,
  Vitest + jsdom + React Testing Library (`tests/`), Playwright (`e2e/`, project `chromium`, `@smoke` tag).
- Pure client page: no Server Actions, route handlers, database, auth, or env vars (no `.env.example` change).
- Versions come from `pnpm view <pkg> version` at build time, never from the research note (R2); if jsdom
  needs Node > 22, pin an older jsdom rather than bump `.nvmrc` without an ADR (R6).
- Diff size: bootstrapping exceeds 400 lines — split into task 001 (scaffold + tooling, `skip-changelog`)
  and task 002 (converter, tests, CHANGELOG, learning note), or label `large-pr-approved` (R8).
- Synthetic data only; the app stores nothing.

## Out of scope
Server-side conversion, a direction toggle/Convert button, number-type inputs, locale negotiation, theming
beyond a readable default, history, deploy or workflow changes.

## Open questions
- None blocking. R4 (Netlify Node 24 note) surfaces only at first deploy and is owner-handled.
