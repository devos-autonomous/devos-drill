# System design: Kilometre ⇄ mile converter (one page)

Date: 2026-12-12 · PRD: `docs/prd/km-mi-converter.md` · Acceptance: `docs/tasks/km-mi-converter/acceptance.json`
· Research: `docs/auto-dev/ad-20261212-1940-a-one-page-app-that/research.md`
· ADRs: `docs/adr/0001` … `docs/adr/0005`

The repository has no application code yet. This design covers two things: the verify pipeline the
first task bootstraps (task 001, AC-14) and the converter itself (task 002, AC-1…AC-13). There is no
backend, no persistence and no auth; all logic runs in the browser.

## Requirements

Functional (each maps to an AC):

| # | Requirement | AC |
|---|---|---|
| R1 | Convert km → mi and mi → km from the single exact constant `KM_PER_MILE = 1.609344`; `miles = km / KM_PER_MILE`, `km = miles × KM_PER_MILE`. | AC-1, AC-2, AC-10 |
| R2 | One text field labelled "Distance" (`type="text" inputmode="decimal"`), one button named "Swap", a visible direction text (`km → mi` / `mi → km`) that is also the Swap button's accessible description, a `role="status"` result, a `role="alert"` error region present at load. Initial direction `km → mi`. | AC-3, AC-12 |
| R3 | `parseDistance(raw)` validates in order: trim → empty ⇒ `E_EMPTY`; syntax `^[+-]?(\d+\.?\d*|\.\d+)$` ⇒ `E_NAN`; `< 0` ⇒ `E_NEGATIVE`; `> 1e12` ⇒ `E_TOO_LARGE`; success normalises `-0` to `+0`. Exact message strings as in the PRD. | AC-4…AC-9 |
| R4 | Result formatted with `Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 })` + ` km` / ` mi`; half rounds away from zero. | AC-1, AC-11 |
| R5 | On error: field `aria-invalid="true"`, `aria-describedby` → alert, status empty; field keeps the raw text the user typed. | AC-4, AC-5 |
| R6 | Swap flips direction and re-converts the current field value without clearing it. | AC-3 |
| R7 | Three test layers: Vitest unit (`src/lib/convert.ts`), Vitest + Testing Library component, one Playwright `@smoke` e2e against `next build && next start`, Chromium project with `locale: 'en-GB'`. | AC-9…AC-13 |
| R8 | Fresh clone on Node 22: `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build` all exit 0; `packageManager` pinned `pnpm@10.x.y`; `engines.node >=22.12`. | AC-14 |

Non-functional:

- Accessibility: WCAG 2.1 SC 3.3.1 (error identification in text) and SC 4.1.3 (status messages announced without focus change).
- Determinism: no locale, timezone or randomness dependence in tests; the formatter locale is pinned in code, the browser locale is pinned in `playwright.config.ts`.
- Delivery: two PRs, each ≤ 400 changed lines excluding lockfiles; `ci.yml`, `deploy.yml` and Netlify config untouched.
- Security/privacy: no env vars, no network calls, no PII; fixtures are plain numbers.
- Strict TypeScript, no `any`; Zod at the one boundary that exists (user input string → number).

## Capacity estimates

Nothing to size: the page is a static shell plus one client bundle, every conversion is O(1) arithmetic on the visitor's device, and there is no server state, so throughput is bounded only by Netlify's static/edge serving. The only budget worth stating is the client JS added by the feature: `convert.ts` + `converter.tsx` + Zod ≈ 15–20 kB gzipped on top of the Next.js runtime; no third-party UI libraries.

## APIs

No HTTP API, server action or route handler. The contracts are module-level.

### `src/lib/convert.ts` (pure; imports Zod only, never React)

```ts
export const KM_PER_MILE = 1.609344;              // exact, NIST SP 811 (F1)
export const MAX_DISTANCE = 1_000_000_000_000;    // 1e12

export type Unit = "km" | "mi";
export type Direction = "km→mi" | "mi→km";        // display text is `km → mi` / `mi → km`

export type ParseErrorCode = "E_EMPTY" | "E_NAN" | "E_NEGATIVE" | "E_TOO_LARGE";
export const PARSE_MESSAGES: Record<ParseErrorCode, string>;   // the four exact PRD strings

export type ParseResult =
  | { ok: true; value: number }                   // finite, ≥ 0, ≤ 1e12, never -0
  | { ok: false; code: ParseErrorCode; message: string };

export const DISTANCE_SYNTAX = /^[+-]?(\d+\.?\d*|\.\d+)$/;
export const distanceSchema: z.ZodNumber;         // z.number().nonnegative(...).max(MAX_DISTANCE, ...)

export function parseDistance(raw: string): ParseResult;
export function kmToMiles(km: number): number;    // km / KM_PER_MILE
export function milesToKm(mi: number): number;    // mi * KM_PER_MILE
export function formatDistance(value: number, unit: Unit): string; // "6.214 mi"
export function convert(value: number, direction: Direction): { value: number; unit: Unit };
```

`parseDistance` algorithm (order is part of the contract, AC-9):

1. `s = raw.trim()`; if `s === ""` → `E_EMPTY`.
2. If `!DISTANCE_SYNTAX.test(s)` → `E_NAN` (rejects `1,5`, `1e3`, `Infinity`, `-abc`, `12abc`).
3. `n = Number(s)`; run `distanceSchema.safeParse(n)`; map the first issue: `too_small` → `E_NEGATIVE`, `too_big` → `E_TOO_LARGE`. Zod's `.nonnegative()` is declared before `.max()` so a negative out-of-range value (`-1000000000001`) reports `E_NEGATIVE` first; the implementation must assert the issue order in a unit test, or check sign before the schema explicitly, to guarantee this.
4. Success: `value = n === 0 ? 0 : n` (normalises `-0`; `Object.is(value, 0)` must hold for `"-0"`).

`formatDistance` uses one module-level `new Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 })` (default `roundingMode: "halfExpand"`) and appends `" " + unit`. It never uses `toFixed`.

### `src/components/converter.tsx` (`'use client'`)

Props: none. Owns all UI state. Exported as `Converter` (default export also fine); `src/app/page.tsx` (Server Component) renders `<Converter />` inside `<main>`.

### Page

`GET /` — the only route. Static (prerendered) HTML; no dynamic data, no cookies, no headers read.

## Data model

No persistent data. In-memory component state only:

```ts
type State = { raw: string; direction: Direction };   // initial: { raw: "", direction: "km→mi" }
```

Everything else is derived on each render, not stored:

- `parsed = parseDistance(raw)`
- `result = parsed.ok ? formatDistance(convert(parsed.value, direction)) : ""`
- `error = parsed.ok ? "" : parsed.message`

Exception to the "error on empty" rule for first paint: the alert region must exist at load and be
**empty** (AC-12), while clearing the field after typing must show `E_EMPTY` (AC-4). The component
therefore tracks `touched: boolean` (set true on the first `onChange`) and shows `error` only when
`touched`. `raw === ""` before any input renders empty alert and empty status.

Element ids are fixed strings (`distance`, `distance-error`, `direction`, `result`) so
`aria-describedby` wiring is static and inspectable by tests; `useId` is not needed because the
component is rendered once per page.

## Components

```mermaid
flowchart LR
  subgraph browser
    P[app/page.tsx<br/>Server Component] --> C[components/converter.tsx<br/>'use client']
    C --> L[lib/convert.ts<br/>pure: parse / convert / format]
    L --> Z[zod]
  end
  subgraph tests
    U[tests/lib/convert.test.ts] --> L
    T[tests/components/converter.test.tsx] --> C
    E[e2e/smoke.spec.ts @smoke] -->|next start :3000| P
  end
```

Runtime pieces (task 002):

| File | Role | Notes |
|---|---|---|
| `src/app/layout.tsx` | Root layout, `<html lang="en-GB">` | From task 001; sets `metadata.title`. |
| `src/app/page.tsx` | Server Component rendering `<main><h1>…</h1><Converter/></main>` | No state; keeps `use client` boundary small. |
| `src/components/converter.tsx` | Client Component: field, Swap button, direction text, alert, status | Markup: `<label for="distance">Distance</label>` · `<input id="distance" type="text" inputMode="decimal" autoComplete="off" aria-invalid={!!error} aria-describedby={error ? "distance-error" : undefined}>` · `<button type="button" aria-describedby="direction" onClick={swap}>Swap</button>` · `<span id="direction">{direction === "km→mi" ? "km → mi" : "mi → km"}</span>` · `<p id="distance-error" role="alert">{error}</p>` · `<output id="result" role="status" aria-live="polite">{result}</output>`. No `<form>` submit; conversion is live on change. |
| `src/lib/convert.ts` | Pure logic and Zod schema | The only module unit tests import for maths. |

Verify pipeline pieces (task 001, no converter code):

| File | Content |
|---|---|
| `package.json` | `packageManager: "pnpm@10.x.y"` (exact), `engines.node: ">=22.12"`, scripts `dev`, `build`, `start`, `typecheck: tsc --noEmit`, `lint: eslint .`, `test: vitest run`, `test:e2e: playwright test`. Deps: `next@16`, `react`, `react-dom`, `zod@4`. Dev: `typescript`, `@types/*`, `eslint`, `eslint-config-next`, `vitest@5`, `@vitest/coverage-v8`, `@vitejs/plugin-react`, `jsdom`, `vite-tsconfig-paths`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/jest-dom`, `@testing-library/user-event@14`, `@playwright/test`. |
| `tsconfig.json` | `strict: true`, `noUncheckedIndexedAccess`, `paths: { "@/*": ["./src/*"] }`, Next plugin. |
| `eslint.config.mjs` | Flat config from `eslint-config-next` (`next lint` is removed in 16). |
| `vitest.config.mts` | `plugins: [tsconfigPaths(), react()]`, `test: { environment: "jsdom", setupFiles: ["tests/setup.ts"], include: ["tests/**/*.test.{ts,tsx}"], coverage: { provider: "v8" } }`. Excludes `e2e/`. |
| `tests/setup.ts` | `import "@testing-library/jest-dom/vitest"`. |
| `tests/smoke.test.ts` | One trivial passing test so `vitest run --coverage` exits 0 with no suites missing. |
| `playwright.config.ts` | `testDir: "e2e"`, `projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], locale: "en-GB" } }]`, `use.baseURL = process.env.BASE_URL ?? "http://localhost:3000"`, `webServer` (`pnpm start`, `url: baseURL`, `reuseExistingServer: !process.env.CI`) only when `BASE_URL` is unset. |
| `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css` | Minimal placeholder page so `next build` succeeds. |
| `.gitignore` additions | `.next/`, `coverage/`, `playwright-report/`, `test-results/`. |

Task 001 is labelled `skip-changelog`; task 002 adds the CHANGELOG entry and the learning note.
Config shapes above are from research summaries (F3, F5–F7); the implementer confirms them with
Context7 before writing (PRD constraint).

Test plan (task 002):

| AC | File | Layer |
|---|---|---|
| AC-9, AC-10, AC-11 | `tests/lib/convert.test.ts` | unit |
| AC-1…AC-8, AC-12 | `tests/components/converter.test.tsx` (`userEvent.setup()`, `getByRole`, `toHaveAccessibleDescription`) | component |
| AC-13 | `e2e/smoke.spec.ts` (`test("converts 10 km", { tag: ["@smoke"] }, …)`, collects `page.on("console")` errors) | e2e |
| AC-14 | CI itself (`ci / verify`) | pipeline |

## Failure modes

| Failure | Effect | Mitigation |
|---|---|---|
| User types text the parser rejects (`12abc`, `1,5`, `1e3`) | Would be silently discarded by `type="number"` (F10) | `type="text"` keeps the raw string in state and shows it back; `E_NAN` in the alert (ADR-0001). |
| `z.coerce.number("")` → `0` would accept empty input | Wrong "0 mi" result | Empty check and regex run before Zod; schema is `z.number()` on an already-parsed number (ADR-0002). |
| `"-0"` input | Page would show `-0 km` | Normalised to `+0` at parse; `formatDistance(0)` → `0`. |
| Values above `1e12` or `Number("1e400") === Infinity` | Unreadable or invalid output | Regex rejects exponent syntax; `.max(1e12)` rejects size; `z.number()` rejects non-finite. |
| `toFixed` rounding (`1.0005` → `1.000`) | AC-11 fails | `Intl.NumberFormat` with `halfExpand` (ADR-0004). |
| Floating-point round trip (`km → mi → km ≠ input` bit-exactly) | Flaky equality tests | Tests use `toBeCloseTo(x, 9)` for round trips and exact equality only for `1.609344 ↔ 1`. |
| Locale differs between dev machine, jsdom and Chromium (decimal comma, grouping) | Snapshot drift | Locale hard-coded in `formatDistance`; `playwright.config.ts` sets `use.locale: 'en-GB'`; Node ships full ICU. |
| Hydration mismatch | Console error → AC-13 fails on "no console errors" | Initial state is a constant (`raw: ""`, `km→mi`); no `Date`, `Math.random` or `window` reads during render. |
| Alert region re-mounted on each error | Screen readers miss the announcement | `<p role="alert">` is always rendered (empty at load, AC-12); only its text changes. |
| Swap after an invalid entry | Must not throw | Swap only flips `direction`; derivation re-runs `parseDistance`, error persists, status stays empty. |
| `pnpm test -- --coverage` without `@vitest/coverage-v8` | `ci / verify` red | Dev dependency pinned to the same major as Vitest (AC-14). |
| `"test": "vitest"` (watch mode) | CI hangs until timeout | Script is `vitest run`. |
| Vitest 5 requires Node ≥ 22.12 | Local `nvm use` of an older 22.x fails | `engines.node >=22.12`; CI uses the latest 22.x via `.nvmrc`. |
| `pnpm/action-setup` with no `version` input | Install step fails | `packageManager` pinned to an exact `pnpm@10.x.y`. |
| Playwright `webServer` starts a second server when `BASE_URL` points at a preview | Port clash / wrong target | `webServer` is defined only when `BASE_URL` is unset. |
| e2e run before `next build` | `next start` fails | README/runbook states `pnpm build && pnpm test:e2e --grep @smoke`; `webServer.command` is `pnpm start`, which fails fast with a clear message if `.next` is missing. |
| PR exceeds 400 lines | `ci / size` red | Split into tasks 001 and 002 (ADR-0005). |

## Scaling path

The design does not need to scale for this feature; the extension points if it ever does:

- More units: replace `KM_PER_MILE` with a factor table keyed by unit pair (all factors relative to metres) and make `Direction` a `{ from: Unit; to: Unit }` pair; `parseDistance` and `formatDistance` are unchanged.
- Locale: thread a `locale` parameter through `formatDistance` and accept the locale's decimal separator in the parser; today both are pinned to `en-GB` on purpose.
- Many fields/forms: move to React Hook Form + `zodResolver`; rejected now as over-engineering (ADR-0002).
- Hosting: the default `.next` output already fits the OpenNext Netlify adapter and `ci.yml`'s preview job; a static export (`output: 'export'`) would be a one-line change if a static host is ever preferred, but is out of scope because it diverges from `ci.yml`'s artifact path.
