# PRD: Kilometre ⇄ mile converter (one page)

Class: feature · Owner: auto-dev `ad-20261212-1940-a-one-page-app-that` · Status: Draft
Research: `docs/auto-dev/ad-20261212-1940-a-one-page-app-that/research.md` (F1, F8–F13, O1-A, O2-A, O3-A, O4-A, O5-A, O6-A).

## Problem
The repository is the Dev OS template with no application code. We need a first, small, fully verified
feature: a single page that converts a distance between kilometres and miles, rejects bad input with a
clear message, and is covered by unit, component and smoke tests so `ci.yml` is green end to end.

## Goals
- Exact conversion from one constant: `KM_PER_MILE = 1.609344` (international mile, NIST SP 811);
  `miles = km / 1.609344`, `km = miles × 1.609344`. No second rounded constant.
- Pure logic in `src/lib/convert.ts` (no React import): `parseDistance(raw: string)` → Zod-validated
  number or a typed error, `kmToMiles`, `milesToKm`, `formatDistance(value, unit)`.
- One Client Component (`src/components/converter.tsx`) rendered by `src/app/page.tsx`: one text field
  (`type="text" inputmode="decimal"`), a direction control (km → mi | mi → km), a Swap button, a live
  result. Result formatted with `Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 })` + unit label.
- Validation messages (exact strings, used by UI and tests):
  `E_EMPTY` "Enter a distance" · `E_NAN` "Enter a number using digits and an optional decimal point,
  e.g. 12.5" · `E_NEGATIVE` "Distance cannot be negative" · `E_TOO_LARGE` "Distance must be
  1,000,000,000,000 or less". Accepted syntax after trim: `^[+-]?(\d+\.?\d*|\.\d+)$`; everything else
  (including `1,5`, `1e3`, `Infinity`) is `E_NAN`.
- Accessible: label tied to the field, errors in a `role="alert"` region linked by `aria-describedby`
  with `aria-invalid="true"`, result in a `role="status"` region (WCAG 2.1 SC 3.3.1, 4.1.3).

## Non-goals
- Other units, unit auto-detection, locale switching, history, persistence, backend, auth, analytics.
- Changing `ci.yml`, `deploy.yml`, or Netlify config (static export stays unverified; default `.next`).

## Users & stories
As a visitor, I want to type a distance and pick a direction so that I see the converted value at once.
As a visitor, I want a plain-text error when my input is not a valid distance so that I can fix it.
As a screen-reader user, I want results and errors announced so that I can use the page without sight.

### Acceptance
- **AC-1** Given the page with direction km → mi · When the user types `10` · Then the status region shows `6.214 mi`.
- **AC-2** Given direction mi → km · When the user types `10` · Then the status region shows `16.093 km`.
- **AC-3** Given `10` entered with km → mi showing `6.214 mi` · When the user presses Swap · Then the direction is mi → km, the field still shows `10`, and the status region shows `16.093 km`.
- **AC-4** Given a value was entered · When the user clears the field · Then an alert shows "Enter a distance", the field has `aria-invalid="true"` and is described by the alert, and the status region is empty.
- **AC-5** Given the page · When the user types `12abc` · Then the field still displays `12abc`, the alert shows the `E_NAN` message, and the status region is empty.
- **AC-6** Given the page · When the user types `-3` · Then the alert shows "Distance cannot be negative".
- **AC-7** Given the page · When the user types `1000000000001` · Then the alert shows "Distance must be 1,000,000,000,000 or less".
- **AC-8** Given direction km → mi · When the user types ` 5 ` (surrounding spaces) · Then the status shows `3.107 mi` and no alert is present.
- **AC-9** Given `parseDistance` · When called with `""`, `"abc"`, `"1,5"`, `"1e3"`, `"-1"`, `"1000000000000.5"`, `"0"`, `".5"`, `"1000000000000"` · Then it returns errors `E_EMPTY`, `E_NAN`, `E_NAN`, `E_NAN`, `E_NEGATIVE`, `E_TOO_LARGE`, and successes `0`, `0.5`, `1e12` respectively.
- **AC-10** Given `kmToMiles` and `milesToKm` · When called with `1.609344` and `1` · Then they return exactly `1` and exactly `1.609344`, and `kmToMiles(milesToKm(x))` is within 1e-9 of `x` for `x` in {0.1, 7, 12345.678}.
- **AC-11** Given `formatDistance` · When called with `(1000000 / 1.609344, "mi")`, `(1.0005, "km")`, `(0, "mi")` · Then it returns `621,371.192 mi`, `1.001 km` (half rounds away from zero, unlike `toFixed`), `0 mi`.
- **AC-12** Given the rendered page · When queried by role · Then the field is reachable via its label text "Distance", the result has `role="status"`, and the error container has `role="alert"` and exists at load (empty).
- **AC-13** Given a production build served on `/` · When a Playwright test tagged `@smoke` types `10` in km → mi · Then it sees `6.214 mi` and no console errors.
- **AC-14** Given a fresh clone on Node 22 · When `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build` run · Then every command exits 0 (lint = `eslint .` flat config; test = `vitest run` with `@vitest/coverage-v8`).

## Success metric
`ci / verify` and `pnpm test:e2e --grep @smoke` green on the PR; every AC maps to a passing test.

## Constraints
- Stack: Next.js 16 App Router, TypeScript strict (no `any`), Zod 4 (`z.number()` after manual string
  parse; never `z.coerce.number()` on the raw string), Vitest + Testing Library + user-event 14,
  Playwright (`BASE_URL ?? http://localhost:3000`, `webServer` only when unset, `locale: 'en-GB'`).
- Confirm config shapes with Context7 before writing them (research was search-summary only).
- The bootstrap exceeds 400 lines: split into task 001 (scaffold + verify pipeline, `skip-changelog`)
  and task 002 (converter + tests), or label `large-pr-approved`.
- No env vars, no PII; fixtures are plain numbers only.

## Out of scope
Two linked fields, `type="number"`, React Hook Form, locale-aware decimal commas, static export, deploy.
