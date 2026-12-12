# PRD: Kilometre ⇄ mile converter (one page)

Class: feature · Owner: auto-dev `ad-20261212-1940-a-one-page-app-that` · Status: Draft (round 2)
Research: `docs/auto-dev/ad-20261212-1940-a-one-page-app-that/research.md` (F1, F8–F13, O1-A, O2-A, O3-A, O4-A, O5-A, O6-A).

## Problem
The repository is the Dev OS template with no application code. We need a first, small, fully verified
feature: a single page that converts a distance between kilometres and miles, rejects bad input with a
clear message, and is covered by unit, component and smoke tests so `ci / verify` is green end to end.

## Goals
- Exact conversion from one constant: `KM_PER_MILE = 1.609344` (international mile, NIST SP 811);
  `miles = km / 1.609344`, `km = miles × 1.609344`. No second rounded constant.
- Pure logic in `src/lib/convert.ts` (no React import): `parseDistance(raw: string)` → Zod-validated
  number or a typed error, `kmToMiles`, `milesToKm`, `formatDistance(value, unit)`.
- One Client Component (`src/components/converter.tsx`) rendered by `src/app/page.tsx`, containing exactly:
  one text field labelled "Distance" (`type="text" inputmode="decimal"`); **one** button with accessible
  name "Swap"; a visible direction text element whose content is exactly `km → mi` or `mi → km`, which is
  also the Swap button's accessible description (`aria-describedby`); a live result. Initial direction is
  `km → mi`; Swap flips it and re-converts the current field value. No other direction control.
  Result formatted with `Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 })` + unit label (`km`/`mi`).
- Validation messages (exact strings, used by UI and tests):
  `E_EMPTY` "Enter a distance" · `E_NAN` "Enter a number using digits and an optional decimal point,
  e.g. 12.5" · `E_NEGATIVE` "Distance cannot be negative" · `E_TOO_LARGE` "Distance must be
  1,000,000,000,000 or less". `parseDistance` checks in this order: trim → empty ⇒ `E_EMPTY`; syntax
  `^[+-]?(\d+\.?\d*|\.\d+)$` fails ⇒ `E_NAN` (so `1,5`, `1e3`, `Infinity`, `-abc` are `E_NAN`);
  `Number(s) < 0` ⇒ `E_NEGATIVE` (checked before the size limit); `> 1e12` ⇒ `E_TOO_LARGE`; otherwise
  success with `-0` normalised to `+0` (`Object.is(value, 0)`), so the page never shows `-0`.
- Accessible: label tied to the field, errors in a `role="alert"` region linked by `aria-describedby`
  with `aria-invalid="true"`, result in a `role="status"` region (WCAG 2.1 SC 3.3.1, 4.1.3).

## Non-goals
- Other units, unit auto-detection, locale switching, history, persistence, backend, auth, analytics.
- Changing `ci.yml`, `deploy.yml`, or Netlify config (preview job stays off; default `.next` output).

## Users & stories
As a visitor, I want to type a distance and swap the direction so that I see the converted value at once.
As a visitor, I want a plain-text error when my input is not a valid distance so that I can fix it.
As a screen-reader user, I want results, errors and the current direction announced so that I can use the page without sight.

### Acceptance
- **AC-1** Given the page just loaded (direction `km → mi`) · When the user types `10` · Then the status region shows `6.214 mi`.
- **AC-2** Given the page just loaded · When the user presses Swap and then types `10` · Then the status region shows `16.093 km`.
- **AC-3** Given `10` entered with `km → mi` showing `6.214 mi` · When the user presses Swap · Then the direction text (and the Swap button's accessible description) equals `mi → km`, the field still shows `10`, and the status region shows `16.093 km`.
- **AC-4** Given a value was entered · When the user clears the field · Then an alert shows "Enter a distance", the field has `aria-invalid="true"` and is described by the alert, and the status region is empty.
- **AC-5** Given the page · When the user types `12abc` · Then the field still displays `12abc`, the alert shows the `E_NAN` message, and the status region is empty.
- **AC-6** Given the page · When the user types `-3` · Then the alert shows "Distance cannot be negative" and the status region is empty.
- **AC-7** Given the page · When the user types `1000000000001` · Then the alert shows "Distance must be 1,000,000,000,000 or less" and the status region is empty.
- **AC-8** Given the page (direction `km → mi`) · When the user types ` 5 ` (surrounding spaces) · Then the status shows `3.107 mi` and the alert is empty.
- **AC-9** Given `parseDistance` · When called with `""`, `"abc"`, `"1,5"`, `"1e3"`, `"-abc"`, `"-1"`, `"-1000000000001"`, `"1000000000000.5"`, `"0"`, `"-0"`, `"+5"`, `".5"`, `"1000000000000"` · Then it returns errors `E_EMPTY`, `E_NAN`, `E_NAN`, `E_NAN`, `E_NAN`, `E_NEGATIVE`, `E_NEGATIVE`, `E_TOO_LARGE`, and successes `0`, `0` (with `Object.is(value, 0)`), `5`, `0.5`, `1e12` respectively.
- **AC-10** Given `kmToMiles` and `milesToKm` · When called with `1.609344` and `1` · Then they return exactly `1` and exactly `1.609344`, and `kmToMiles(milesToKm(x))` is within 1e-9 of `x` for `x` in {0.1, 7, 12345.678}.
- **AC-11** Given `formatDistance` · When called with `(1000000 / 1.609344, "mi")`, `(1.0005, "km")`, `(0, "mi")` · Then it returns `621,371.192 mi`, `1.001 km` (half rounds away from zero, unlike `toFixed`), `0 mi`.
- **AC-12** Given the rendered component · When queried by role · Then a textbox labelled "Distance" with `inputmode="decimal"` exists, exactly one button named "Swap" exists with accessible description `km → mi`, a `role="status"` element exists, and a `role="alert"` element exists at load and is empty.
- **AC-13** Given `playwright.config.ts` defines a project named `chromium` with `locale: 'en-GB'`, `package.json` has a `test:e2e` script, and a production build (`next build && next start`) is served · When `pnpm test:e2e --grep @smoke` opens `/` and types `10` · Then it sees `6.214 mi` in the status region and no console errors.
- **AC-14** Given a fresh clone on Node 22 · When `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build` run · Then every command exits 0 (lint = `eslint .` flat config; test = `vitest run` with `@vitest/coverage-v8`), and `package.json` declares `packageManager` as an exact pinned `pnpm@10.x.y` (so `pnpm/action-setup` without a `version` input works) and `engines.node` `>=22.12`, consistent with `.nvmrc` (`22`).

## Success metric
`ci / verify`, `ci / size` and `ci / changelog` green on each PR. `pnpm test:e2e --grep @smoke` passes
locally against `next build && next start` (the CI e2e job is off until `DEVOS_E2E_PREVIEW` is enabled),
with the Playwright trace attached to the task-002 PR as UI evidence. Every AC maps to a passing test.

## Constraints
- Stack: Next.js 16 App Router, TypeScript strict (no `any`), Zod 4 (`z.number()` after manual string
  parse; never `z.coerce.number()` on the raw string), Vitest + Testing Library + user-event 14,
  Playwright: `test:e2e` = `playwright test`; project `chromium`; `baseURL = BASE_URL ?? http://localhost:3000`;
  `webServer` (`next start`) only when `BASE_URL` is unset; `use.locale: 'en-GB'`.
- Confirm config shapes with Context7 before writing them (research was search-summary only).
- Two tasks, one PR each (acceptance.json `task` field): **001** scaffold + verify pipeline (AC-14; code
  only, label `skip-changelog`, no converter) and **002** converter + tests (AC-1…AC-13, CHANGELOG entry,
  learning note). Each PR ≤ 400 changed lines excluding lockfiles.
- No env vars, no PII; fixtures are plain numbers only.

## Out of scope
Separate direction selector, two linked fields, `type="number"`, React Hook Form, locale-aware decimal
commas, static export, deploy, `large-pr-approved` single-PR option.
