# PRD: One-page kilometres ⇄ miles converter

Class: feature · Owner: auto-dev (`ad-20261213-0036-a-one-page-app-that`) · Status: Draft
Research: `docs/auto-dev/ad-20261213-0036-a-one-page-app-that/research.md` (F1–F13, O1–O6)

## Problem
Someone who needs a quick, trustworthy distance conversion gets ad-laden sites, wrong constants
(the US survey mile) or silent float artefacts. The repository has no application code yet, so this
feature also bootstraps the project on the stack `CLAUDE.md` and `ci.yml` already assume.

## Goals
- A single page at `/` that converts km → mi and mi → km live, using the exact factor
  1 mi = 1.609344 km (NIST SP 811 B.8); the reverse direction is division by that constant.
- Every invalid input is rejected with a text message that names the fix (WCAG 3.3.1/3.3.3).
- Logic is pure and unit-tested; the page is component-tested; one `@smoke` E2E runs in CI.

## Non-goals
- Other units, unit auto-detection ("5 km"), persistence, accounts, analytics, i18n of the UI,
  a server action or API route (computation is client-only, F3).

## Users & stories
As a visitor, I want to type a distance and pick a direction so that I see the converted value
instantly; and when I mistype, I want to be told what to fix rather than get a wrong number.

### Design decisions (from research)
- UI (O4-B): one labelled text field `Distance` (`type="text"`, `inputmode="decimal"`), a
  direction control with options `km → mi` (default) and `mi → km`, a result read-out in an
  `aria-live="polite"` region. No submit button; conversion runs on every change.
- Parsing (F6): trim; accept only `^(\d+(\.\d*)?|\.\d+)$` (dot decimal separator); then `Number()`.
  Range: 0 ≤ value ≤ 1 000 000 000 000. Exponent notation, hex, `Infinity`, `NaN`, commas and
  negatives are errors.
- Validation (O2-A): `src/lib/conversion.ts` exposes `parseDistance`, `kmToMi`, `miToKm`,
  `formatDistance`, plus a Zod schema for `{ value: string, unit: "km" | "mi" }`. No `z.coerce`.
- Formatting (O5-A): `Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 })`, no forced
  trailing zeros, result text is `<number> <unit>`.
- Errors (F10): message text rendered in an element the input references via `aria-describedby`;
  `aria-invalid="true"` only while invalid; result hidden while invalid.

### Acceptance
IDs map to `docs/tasks/km-mi-converter/acceptance.json`.

- **AC-1** Given the app is running · When a visitor opens `/` · Then they see a level-1 heading,
  a text field labelled "Distance", a direction control defaulting to `km → mi`, no result and no error.
- **AC-2** Given direction `km → mi` · When the visitor enters `100` · Then the live region reads
  `62.137 mi` with no button press.
- **AC-3** Given direction `mi → km` · When the visitor enters `10` · Then the result reads `16.093 km`.
- **AC-4** Given `100` entered and `62.137 mi` shown · When the direction is switched to `mi → km`
  · Then the result reads `160.934 km`.
- **AC-5** Given the pure functions · When `miToKm(1)`, `kmToMi(1.609344)` and a round trip
  `kmToMi(miToKm(x))` for 0 ≤ x ≤ 1e12 are evaluated · Then they return 1.609344, 1 and x within
  relative 1e-12, and the module declares exactly one constant `1.609344`.
- **AC-6** Given `formatDistance` · When given 1609.344 km, 0.62137 mi, 1.2427 mi and 0 mi · Then it
  returns `1,609.344 km`, `0.621 mi`, `1.243 mi` and `0 mi` (3 max decimals, half-expand, grouping).
- **AC-7** Given any direction · When the field is empty or whitespace only · Then no result and no
  error are shown and the field has no `aria-invalid`.
- **AC-8** Given any direction · When the value is `abc`, `12abc`, `1.2.3`, `1e3`, `0x10`, `Infinity`
  or `NaN` · Then the error "Enter a number such as 12.5" is shown, the field has
  `aria-invalid="true"` and `aria-describedby` pointing at the message, and no result is shown.
- **AC-9** Given any direction · When the value is `1,5` · Then the error "Use a dot as the decimal
  separator, for example 1.5" is shown and no result is shown.
- **AC-10** Given any direction · When the value is `-5` · Then the error "Distance cannot be
  negative" is shown and no result is shown.
- **AC-11** Given any direction · When the value exceeds 1 000 000 000 000 · Then the error "Enter a
  distance of at most 1,000,000,000,000" is shown and no result is shown.
- **AC-12** Given the error from AC-8 is shown · When the value is replaced with `5` · Then the error
  disappears, `aria-invalid` is removed and the result `3.107 mi` is shown.
- **AC-13** Given the Zod form schema · When parsed with `unit: "yd"`, with `value` missing, or with
  `value: ""` · Then `safeParse` fails; with `{ value: "5", unit: "mi" }` it succeeds with a number 5.
- **AC-14** Given a clean checkout on Node 22 · When `pnpm install --frozen-lockfile && pnpm typecheck
  && pnpm lint && pnpm test -- --coverage && pnpm build` runs · Then every command exits 0 and
  `pnpm test:e2e -- --project=chromium --grep @smoke` passes at least one test covering AC-2 and AC-8.

## Success metric
None instrumented (no analytics by design). Done = AC-1..AC-14 green in `ci / verify`.

## Constraints
- Stack (O1-A): Next.js 16 App Router, TypeScript strict, pnpm with an exact `packageManager` pin,
  ESLint 9 flat config (`eslint .`), Vitest + jsdom + Testing Library, Playwright chromium with
  `BASE_URL` → `use.baseURL` and `webServer` skipped when `BASE_URL` is set. Record in an ADR.
- Client Component only for the form; the page itself stays a Server Component. No `any`.
- Synthetic numbers only; no PII anywhere. No `.env*` beyond `.env.example` (no new env vars).
- PR size: the scaffold may exceed 400 lines; prune boilerplate first, else label `large-pr-approved`
  or split into `001-bootstrap` + `002-converter` under this PRD. Do not edit `ci.yml`/`deploy.yml`.

## Out of scope
- Two linked fields (O4-A), decimal libraries, `type="number"`, comma-decimal acceptance,
  negative distances, static export, coverage thresholds, property-based testing dependency.

## Open questions
- U1 (`pnpm test -- --coverage` forwarding) and U2 (jsdom 31 Node floor) must be checked locally by
  the implementer before the first CI run (research Risks).
