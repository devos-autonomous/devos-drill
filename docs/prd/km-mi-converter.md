# PRD: One-page kilometres ⇄ miles converter

Class: feature · Owner: auto-dev (`ad-20261213-0036-a-one-page-app-that`) · Status: Draft (round 3)
Research: `docs/auto-dev/ad-20261213-0036-a-one-page-app-that/research.md` (F1–F13, O1–O6)

## Problem
Someone who needs a quick, trustworthy distance conversion gets ad-laden sites, wrong constants
(the US survey mile) or silent float artefacts. The repository has no application code yet, so this
feature also bootstraps the project on the stack `CLAUDE.md` and `ci.yml` already assume.

## Goals
- A single page at `/` that converts km → mi and mi → km live, using the exact factor
  1 mi = 1.609344 km (NIST SP 811 B.8); the reverse direction is division by that constant.
- Every invalid input is rejected with a text message that names the fix (WCAG 3.3.1/3.3.3).
- Logic is pure and unit-tested; the page is component-tested; one `@smoke` E2E runs locally
  (Playwright `webServer`) and in the preview E2E job (`ci / e2e-preview`) when that job is enabled.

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
- Parsing (F6): `parseDistance(raw: string)` is the only validator (no server boundary exists, so
  it is the boundary validator in the sense of `CLAUDE.md`; Zod is not added). It trims, then applies
  these rules **in order**, the first match wins:
  1. empty → no value, no error;
  2. matches `^-(\d+(\.\d*)?|\.\d+)$` and the number is non-zero → "Distance cannot be negative"
     (`-0`, `-0.0`, `-.0` are accepted as 0; the parser returns `+0`);
  3. matches `^\d+,\d{1,2}$` → "Use a dot as the decimal separator, for example 1.5";
  4. does not match `^(\d+(\.\d*)?|\.\d+)$` → "Enter a number such as 12.5" (so `1,000`, `-abc`,
     `1e3`, `0x10`, `Infinity`, `NaN`, `.` all get this message);
  5. `Number(text)` > 1 000 000 000 000 → "Enter a distance of at most 1,000,000,000,000";
  6. otherwise the value is `Number(text)`.
- Conversion: `src/lib/conversion.ts` exports `MI_IN_KM = 1.609344`, `kmToMi`, `miToKm`,
  `parseDistance`, `formatDistance`. The literal `1.609344` appears exactly once in the module source.
- Formatting (O5-A): `Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 })` (default
  `halfExpand`), no forced trailing zeros, result text is `<number> <unit>`.
- Errors (F10): message text rendered in an element the input references via `aria-describedby`;
  `aria-invalid="true"` only while invalid; the result region stays mounted but empty while the
  field is empty or invalid (never unmounted, so the `aria-live` region keeps announcing).

### Acceptance
IDs and wording are identical to `docs/tasks/km-mi-converter/acceptance.json`.

- **AC-1** Given the app is running · When a visitor opens `/` · Then the page shows a level-1
  heading, a text field labelled "Distance" (`type="text"`, `inputmode="decimal"`), a direction
  control whose default selection is `km → mi`, the result region is present and empty, and no
  error message is rendered.
- **AC-2** Given the direction is `km → mi` · When the visitor enters `100`, then ` 100 ` (surrounding
  spaces), then `.5` · Then without pressing any button the `aria-live="polite"` result region reads
  `62.137 mi`, `62.137 mi` and `0.311 mi` respectively.
- **AC-3** Given the direction is `mi → km` · When the visitor enters `10` · Then the result region
  reads `16.093 km`.
- **AC-4** Given `100` is entered with direction `km → mi` and the result reads `62.137 mi` · When the
  visitor switches the direction to `mi → km` · Then the result region reads `160.934 km` without
  re-entering the value.
- **AC-5** Given `kmToMi` and `miToKm` in `src/lib/conversion.ts` · When `miToKm(1)`, `kmToMi(1.609344)`
  and the round trip `kmToMi(miToKm(x))` for x in {0, 1, 0.1, 123.456, 1e12} are evaluated · Then
  `miToKm(1)` is exactly 1.609344, |`kmToMi(1.609344)` − 1| ≤ 1e-12, |`kmToMi(miToKm(x))` − x| ≤
  1e-12 · max(1, |x|) for every sample x, and `src/lib/conversion.ts` exports `MI_IN_KM = 1.609344`
  and the literal `1.609344` appears exactly once in the module source.
- **AC-6** Given `formatDistance` · When called with (1609.344, "km"), (0.62137, "mi"), (1.2427, "mi"),
  (0.0625, "km") and (0, "mi") · Then it returns `1,609.344 km`, `0.621 mi`, `1.243 mi`, `0.063 km`
  and `0 mi` respectively (en-GB, at most 3 fraction digits, halfExpand — 0.0625 is an exact tie that
  halfEven would render as 0.062 — no forced trailing zeros).
- **AC-7** Given any direction · When the Distance field is empty or contains only whitespace · Then
  the result region is present and empty, no error message is rendered, and the field has no
  `aria-invalid` attribute.
- **AC-8** Given any direction · When the field contains any of `abc`, `12abc`, `1.2.3`, `1e3`, `0x10`,
  `Infinity`, `NaN`, `1,000`, `-abc`, `.` · Then the error text "Enter a number such as 12.5" is
  rendered, the field has `aria-invalid="true"` and an `aria-describedby` that references the error
  element's id, and the result region is present and empty.
- **AC-9** Given any direction · When the field contains `1,5` or `12,50` · Then the error text "Use a
  dot as the decimal separator, for example 1.5" is rendered with `aria-invalid="true"` on the field,
  and the result region is present and empty.
- **AC-10** Given direction `km → mi` · When the field contains `-5` or `-0.5` · Then the error text
  "Distance cannot be negative" is rendered with `aria-invalid="true"` on the field and the result
  region is present and empty; when it contains `-0` no error is rendered and the result reads `0 mi`.
- **AC-11** Given any direction · When the field contains `1000000000001` or `1000000000000.5`
  (greater than 1e12) · Then the error text "Enter a distance of at most 1,000,000,000,000" is
  rendered with `aria-invalid="true"` on the field and the result region is present and empty;
  `1000000000000` is accepted: no error is rendered and the result region is non-empty.
- **AC-12** Given the field contains `abc` and the AC-8 error is rendered · When the visitor replaces
  the value with `5` with direction `km → mi` · Then the error element is removed, `aria-invalid` is
  no longer present on the field, and the result region reads `3.107 mi`.
- **AC-13** Given a clean checkout on the Node version in `.nvmrc`, pnpm pinned via `package.json`
  `packageManager`, and `BASE_URL` unset · When `pnpm install --frozen-lockfile`, `pnpm typecheck`,
  `pnpm lint`, `pnpm test -- --coverage`, `pnpm build` and `pnpm exec playwright install chromium`
  run in sequence, then `pnpm test:e2e -- --project=chromium --grep @smoke` runs against the
  Playwright `webServer` · Then
  every command exits 0 and at least one Playwright test tagged `@smoke` runs and passes, covering the
  AC-2 happy path (`100` → `62.137 mi`) and the AC-8 error path (`abc` → error text) against the served page.

## Success metric
None instrumented (no analytics by design). Done = AC-1..AC-12 and the non-E2E part of AC-13 green in
`ci / verify`; the AC-13 `@smoke` run passes locally (webServer) and in `ci / e2e-preview` when
`DEVOS_E2E_PREVIEW` is enabled (that job sets `BASE_URL` to the preview URL).

## Constraints
- Stack (O1-A): Next.js 16 App Router, TypeScript strict, pnpm with an exact `packageManager` pin,
  ESLint 9 flat config (`eslint .`), Vitest + jsdom + Testing Library, Playwright chromium with
  `BASE_URL` → `use.baseURL` and `webServer` skipped when `BASE_URL` is set. Record in an ADR.
- `package.json` `test` script is `vitest run` (U1 fallback: works whether or not pnpm strips the
  leading `--` in `pnpm test -- --coverage`; AC-13 asserts the CI form exits 0).
- jsdom is pinned to a version whose `engines` range allows the Node 22.x that `.nvmrc` resolves to
  on `setup-node` (U2 fallback; jsdom 29 if 31 does not).
- Client Component only for the form; the page itself stays a Server Component. No `any`.
- Synthetic numbers only; no PII anywhere. No `.env*` beyond `.env.example` (no new env vars).
- PR size: the scaffold may exceed 400 lines; prune boilerplate first, else label `large-pr-approved`
  or split into `001-bootstrap` + `002-converter` under this PRD. Do not edit `ci.yml`/`deploy.yml`.

## Out of scope
- Two linked fields (O4-A), a Zod schema (no server boundary; `parseDistance` is the single rule),
  decimal libraries, `type="number"`, comma-decimal acceptance, negative distances, static export,
  coverage thresholds, property-based testing dependency.

## Open questions
- U1 (`pnpm test -- --coverage` forwarding) and U2 (jsdom Node floor): owner = the implementer, checked
  locally before the first commit; the fallbacks above are already in scope, so neither blocks an AC.
