# Design: Kilometre ⇄ mile converter (one page)

Date: 2026-12-13 · PRD: `docs/prd/km-mi-converter.md` · Acceptance: `docs/tasks/km-mi-converter/acceptance.json`
Research: `docs/auto-dev/ad-20261213-0311-a-one-page-app-that/research.md`
ADRs: `0001` (two linked fields, single-source state) · `0002` (raw-string Zod validation, fixed number
policy) · `0003` (default server build, not static export) · `0004` (plain CSS, no Tailwind)

The repository has no application code yet (no `package.json`, `src/`, lockfile or `.gitignore`), so this
design covers two things: the toolchain bootstrap that makes the four CI verify commands exist, and the
converter itself. Everything runs in the visitor's browser; there is no backend, no persistence and no auth.

## Requirements

Functional (from the acceptance contract; IDs are the test oracle):

| AC | Requirement | Where it is satisfied |
|---|---|---|
| AC-1, AC-2 | Typing in either field live-updates the other; `role="status"` reads `<src> <unit> = <res> <unit>` | `Converter` + `formatDistance` |
| AC-3 | `KM_PER_MILE = 1.609344`; `kmToMiles`, `milesToKm` exact, zero-safe, round-trip within 1e-9 | `src/lib/convert.ts` |
| AC-4 | Blank/whitespace source clears the other field and status; no error, no `aria-invalid` | `parseDistance` → `empty` |
| AC-5 | `abc`, `12abc`, `1e3`, `0x10`, `1,5`, `1.2.3`, `--1` → format error, `aria-invalid`, `aria-describedby` | `DECIMAL_RE` in the Zod schema |
| AC-6 | `-5` → "Distance cannot be negative" | `.nonnegative()` |
| AC-7 | `> 1e15` → "Enter a value of at most 1,000,000,000,000,000"; `1e15` accepted | `.max(MAX_DISTANCE)` |
| AC-8 | `"0.5"`, `".5"`, `"12."`, `" 7 "`, `"0"` accepted as 0.5, 0.5, 12, 7, 0 | `.trim()` + `DECIMAL_RE` |
| AC-9 | `<input type="text" inputmode="decimal" autocomplete="off">`, visible `<label>`s, `role="status"` | `Converter` markup |
| AC-10 | `pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build` green; `@smoke` e2e against the built app | toolchain (Components) |
| AC-11 | Derived value has no grouping, `.` decimal, is re-parseable when the visitor edits it | single formatter, single-source state |
| AC-12 | Editing the other field clears the first field's error | single-source state (only the source carries an error) |

Non-functional:
- Accessibility: WCAG ARIA21 (`aria-invalid` only after a non-empty value fails; message linked by
  `aria-describedby`) and ARIA19/4.1.3 (results in a `role="status"` live region that exists in the DOM
  before its text changes, so screen readers announce updates).
- Determinism: one fixed formatter `Intl.NumberFormat('en-US', { maximumFractionDigits: 6, useGrouping: false })`
  for every number written into a field or the status text; tests pin strings or use `toBeCloseTo`.
- Stack constraints (CLAUDE.md + PRD): Next.js 16 App Router, React 19, TypeScript 5.x strict (no `any`),
  pnpm only, ESLint 9 flat config, Vitest + RTL + jest-dom (`/vitest` entry), Playwright project `chromium`,
  `BASE_URL` honoured, `.nvmrc` ≥ 22.12.
- Security/privacy: no user data leaves the page, no network calls, no env vars, no PII anywhere (synthetic
  test values only). The PRD template's authorization AC is N/A: there is no route handler, server action,
  query or identity to authorize.

## Capacity estimates

One pre-rendered static page (~5 KB HTML + the Next/React client runtime, ~100 KB gzipped) served from the
host's CDN; per keystroke the browser runs one regex, one division or multiplication and one `Intl` format
(microseconds, O(1)). There is no server compute or storage to size; traffic scaling is the CDN's problem.

## APIs

No HTTP API, route handler or server action exists. The only contracts are the route and the module API.

**Route** `GET /` — static, prerendered at build time by `src/app/page.tsx` (server component) which renders
the `'use client'` `<Converter />`. No params, no cookies, no headers.

**Module `src/lib/convert.ts`** (framework-free, no React import; the single home of the math, the
validation policy and the formatter):

```ts
export const KM_PER_MILE = 1.609344;                 // NIST SP 811 B.8, exact
export const MAX_DISTANCE = 1_000_000_000_000_000;   // 1e15, exactly representable (< MAX_SAFE_INTEGER)
export type Unit = 'km' | 'mi';
export const UNITS: Record<Unit, { label: string; other: Unit }>;   // 'Kilometres'/'Miles'
export const ERROR_MESSAGES: {
  format: 'Enter a number using digits and an optional dot (.) decimal separator';
  negative: 'Distance cannot be negative';
  max: 'Enter a value of at most 1,000,000,000,000,000';
};
export function kmToMiles(km: number): number;        // km / KM_PER_MILE
export function milesToKm(mi: number): number;        // mi * KM_PER_MILE
export function convert(value: number, from: Unit): number;
export type ParseResult =
  | { kind: 'empty' }                                 // trimmed input is ''  → clear, no error
  | { kind: 'ok'; value: number }                     // finite, ≥ 0, ≤ MAX_DISTANCE (−0 normalised to 0)
  | { kind: 'error'; message: string };               // first Zod issue's message, one of ERROR_MESSAGES
export function parseDistance(raw: string): ParseResult;
export function formatDistance(n: number): string;    // the one fixed en-US, 6-fraction-digit, no-grouping formatter
```

Validation schema (Zod 4, applied to the **string**, never `z.coerce.number()`):
`z.string().trim().regex(DECIMAL_RE, { error: ERROR_MESSAGES.format }).transform(Number)
 .pipe(z.number().nonnegative({ error: ERROR_MESSAGES.negative }).max(MAX_DISTANCE, { error: ERROR_MESSAGES.max }))`
with `DECIMAL_RE = /^-?(?:\d+\.?\d*|\.\d+)$/` (digits, at most one `.`, optional leading `-`; no exponent,
hex, comma or grouping). `parseDistance` checks for the blank case before `safeParse` so blank is never an
error. If the installed Zod's `.transform().pipe()` does not short-circuit on a regex failure as the
research expects, the implementer replaces the chain with regex check → `Number()` → `z.number()` schema;
the exported contract above does not change.

**Component `src/app/converter.tsx`** — `'use client'`, no props. Markup contract (AC-9), ids static
because there is one instance per page:

```
<label for="km">Kilometres</label>
<input id="km" type="text" inputmode="decimal" autocomplete="off"
       aria-invalid="true"?  aria-describedby="km-error"?>      ← both attributes only while km is the
<p id="km-error">…</p>?                                           source and parse → error
<label for="mi">Miles</label> … same shape with "mi" …
<p role="status" aria-live="polite">10 km = 6.213712 mi</p>      ← always rendered, text '' when nothing
```

## Data model

Nothing is persisted. In-memory component state is two values (ADR-0001):

```ts
source: Unit        // the field the visitor last edited; starts 'km'
raw: string         // exactly what they typed into it; starts ''
```

Everything else is derived on render: `parsed = parseDistance(raw)`; `result = parsed.kind === 'ok' ?
convert(parsed.value, source) : null`; the source field shows `raw`, the other field shows
`result === null ? '' : formatDistance(result)`; the status text is
`` `${formatDistance(parsed.value)} ${source} = ${formatDistance(result)} ${other}` `` when `ok`, else `''`;
the error (message + `aria-invalid` + `aria-describedby`) is rendered only on the source field and only
when `parsed.kind === 'error'`. Editing a field does `setSource(unit); setRaw(event.target.value)` — so when
the visitor appends a digit to the derived field, its formatted text (re-parseable by construction, AC-11)
becomes the new `raw` and the roles swap, which also clears the previous source's error (AC-12).

## Components

```
src/app/layout.tsx          root layout: <html lang="en">, metadata title, imports globals.css
src/app/page.tsx            server component: <h1>, renders <Converter />
src/app/converter.tsx       'use client' component described above (state, markup, no math)
src/app/globals.css         single-column layout, focus ring, error colour (ADR-0004: plain CSS)
src/lib/convert.ts          constants, conversion, Zod schema, parseDistance, formatDistance
tests/setup.ts              import '@testing-library/jest-dom/vitest'
tests/lib/convert.test.ts   AC-3, AC-8 + every ERROR_MESSAGES rejection (AC-5/6/7 at the module level)
tests/app/converter.test.tsx AC-1, AC-2, AC-4, AC-5, AC-6, AC-7, AC-9, AC-11, AC-12 (jsdom + RTL + user-event)
e2e/converter.spec.ts       @smoke: load /, AC-1, one AC-5 case (AC-10)
```

Toolchain (bootstrap; versions are whatever `pnpm add` resolves today, then verified against
`node_modules` types — research could not confirm exact versions):

| File | Content that matters |
|---|---|
| `package.json` | scripts `dev: next dev`, `build: next build`, `start: next start`, `typecheck: tsc --noEmit`, `lint: eslint .`, `test: vitest run` (so `pnpm test -- --coverage` → `vitest run --coverage`), `test:e2e: playwright test`; `packageManager: pnpm@<version>` |
| deps | `next@16`, `react@19`, `react-dom@19`, `zod@4` |
| devDeps | `typescript@5`, `@types/{node,react,react-dom}`, `eslint@9`, `eslint-config-next@16`, `vitest`, `@vitest/coverage-v8` (declared, or Vitest prompts and CI hangs), `@vitejs/plugin-react`, `jsdom`, `vite-tsconfig-paths`, `@testing-library/{react,dom,jest-dom,user-event}` (jest-dom direct so `/vitest` resolves), `@playwright/test` |
| `tsconfig.json` | `strict`, `noUncheckedIndexedAccess`, `paths { "@/*": ["./src/*"] }`, includes `src`, `tests`, `e2e` |
| `next.config.ts` | empty config (default server output, ADR-0003) |
| `eslint.config.mjs` | `defineConfig` + `nextVitals` + `nextTs`; `globalIgnores(['.next/**', 'coverage/**', 'test-results/**', 'playwright-report/**', 'next-env.d.ts'])` |
| `vitest.config.mts` | React plugin, `tsconfigPaths()`, `environment: 'jsdom'`, `setupFiles: ['tests/setup.ts']`, `include: ['tests/**/*.test.{ts,tsx}']` (keeps Playwright specs out), `coverage.include: ['src/**']`, no thresholds |
| `playwright.config.ts` | `projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }]`, `use.baseURL = process.env.BASE_URL ?? 'http://localhost:3000'`, `webServer` only when `BASE_URL` is unset: `{ command: 'pnpm start', url: 'http://localhost:3000', reuseExistingServer: !process.env.CI }` (a prior `pnpm build` is assumed, matching the AC-10 order); `testDir: 'e2e'` |
| `.gitignore` | `node_modules/`, `.next/`, `out/`, `coverage/`, `test-results/`, `playwright-report/`, `next-env.d.ts`, `*.tsbuildinfo`, `.env*.local` |
| `.nvmrc` | `22.12` (Vitest 5 needs ≥ 22.12.0; `22` alone is not a guarantee locally) |

Scaffolding method: run `pnpm create next-app@latest . --ts --app --src-dir --eslint --no-tailwind
--use-pnpm --yes`, then delete the generated `AGENTS.md`, `public/*.svg`, demo page content and any
`README` boilerplate so the diff stays small; hand-write the Vitest and Playwright configs. Hand-writing
every file is an acceptable alternative if the generator's flags misbehave; the resulting file set is the
same.

Recommended PR split (CI `size` job caps a PR at 400 changed lines; Markdown counts):

| PR / task | Contains | Est. lines | Changelog |
|---|---|---|---|
| 1 `chore/001-scaffold` | toolchain files above, placeholder `page.tsx`/`layout.tsx`, `src/lib/convert.ts` + `tests/lib/convert.test.ts` (gives typecheck/lint/test/coverage something real; avoids Vitest's "no test files" exit 1) | ~340 | `skip-changelog` (nothing user-visible yet) |
| 2 `feature/002-converter` | `converter.tsx`, final `page.tsx`, `globals.css`, component + e2e tests, CHANGELOG, learning note, README/architecture updates | ~380 | `Added` entry |

If PR 2 lands above 400 after writing, label it `large-pr-approved` rather than split tests from the
component they assert.

### Required changes outside `docs/design/` and `docs/decisions/` (not made here)

| What | Where | Who / stage |
|---|---|---|
| Create the task files for the split above (`docs/tasks/001-scaffold.md`, `docs/tasks/002-converter.md`) with the AC → test mapping from this doc | `docs/tasks/` | plan stage |
| Pin Node: `22` → `22.12` | `.nvmrc` | implementer, PR 1 |
| All toolchain and source files listed in Components | repo root, `src/`, `tests/`, `e2e/` | implementer + test-engineer, PRs 1–2 |
| Remove "ADRs (no hard-to-reverse decision)" from the PRD's Out-of-scope list: this stage wrote four ADRs because each choice had a live alternative | `docs/prd/km-mi-converter.md` | spec owner / orchestrator |
| Add an `## Overview`/`## Contracts` section for this feature (components, trust boundary = the input field, no persisted data) | `docs/architecture.md` | implementer, PR 2 (DoD 10) |
| Replace the two-line stub with install/dev/verify/e2e commands, including "run `pnpm build` before `pnpm test:e2e`" and that `BASE_URL` is a test-time variable only (no `.env.example`/runbook entry: the app reads no env) | `README.md` | implementer, PR 2 |
| `## [Unreleased] / ### Added` entry; learning note + `INDEX.md` line | `CHANGELOG.md`, `docs/learning/` | implementer, PR 2 |
| No change needed: `verify` job already runs the four commands; `DATABASE_URL` is unused and harmless | `.github/workflows/ci.yml` | — |
| `preview-deploy` uploads `.next` with `netlify deploy --dir=site`, which is not a supported path for a server build (ADR-0003); gated off by `DEVOS_E2E_PREVIEW`, so not blocking | `.github/workflows/ci.yml` | owner, when enabling previews (M4) |

## Failure modes

| Failure | Effect | Mitigation |
|---|---|---|
| Visitor types the first character of a valid value (`-`, `.`) | Format error flashes until the next keystroke | Accepted (live validation per keystroke, ARIA21 compliant because the field is non-empty); revisit if friction is reported |
| `"-0"` / `"-0.0"` passes `.nonnegative()` and formats as `-0` | Status would read "-0 km = -0 mi" | `parseDistance` normalises `-0` to `0`; unit test covers it |
| Browser locale uses `,` on the `inputmode="decimal"` keypad | Visitor cannot type a decimal; gets the AC-5 error | Known, out of scope per PRD open question; the error message names the `.` separator |
| Values near `1e15` lose fractional precision in doubles | Derived digits beyond ~16 significant figures are noise | Cap at `1e15` (AC-7) keeps output honest; tests use formatted strings |
| Hydration mismatch between server and client render | Console error, lost interactivity | Initial state is `''`/`'km'` on both sides; no `Date`, `Math.random`, locale or `window` reads during render |
| Live region text changes before the region exists | Screen readers miss the first result | `role="status"` element is always rendered (empty string content) |
| `@vitest/coverage-v8` missing or `test` script is `vitest` (watch) | `pnpm test -- --coverage` prompts/hangs in CI | Declared devDependency; `test: vitest run`; AC-10 run proves it |
| Vitest collects `e2e/*.spec.ts` or Playwright collects `tests/` | Spurious failures | `include` in Vitest; `testDir: 'e2e'` in Playwright |
| Node < 22.12 locally | Vitest 5 refuses to start | `.nvmrc` pinned to `22.12`; CI resolves via `node-version-file` |
| Zod 4 `.transform().pipe()` runs the number checks on a regex failure | Wrong (double) error or crash | Verify against installed types; fallback parse order given in APIs |
| TypeScript 7 installed as `typescript` | ESLint config fails to load | Pin `typescript@5` |
| Port 3000 already in use when running `pnpm test:e2e` locally | Playwright `webServer` fails to start | `reuseExistingServer` outside CI; document in README |
| `large-pr-approved`/`skip-changelog` labels forgotten | `size` or `changelog` CI job fails | Listed per PR in the split table; labels do not retrigger CI, rerun the failed job |

## Scaling path

Nothing in this feature needs to scale: the page is static and all work is client-side. If a third unit
arrives, move the unit table to `src/data/units.ts` (factor-to-metres per unit) and make `convert` table
driven; if sharing or history is wanted, put `source` and `raw` in the URL query string rather than adding
storage; if `,`-locale complaints come in, normalise `,` → `.` inside `parseDistance` and decide what
`1,000` means (ADR-0002 "revisit if"). Adding a backend later is possible because the build stays a
default server build (ADR-0003).
