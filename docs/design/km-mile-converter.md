# System design: one-page kilometre ⇄ mile converter

Date: 2026-12-13 · PRD: `docs/prd/km-mile-converter.md` · Acceptance: `docs/tasks/km-mile-converter/acceptance.json`
Research: `docs/auto-dev/ad-20261213-0646-a-one-page-app-that/research.md`
ADRs: [0001](../decisions/0001-validate-distance-input-with-text-field-and-shared-zod-schema.md) input element + validation ·
[0002](../decisions/0002-convert-on-the-client-with-pure-functions-and-no-server-boundary.md) client-only conversion ·
[0003](../decisions/0003-format-results-with-intl-numberformat-pinned-to-en-us.md) display rounding ·
[0004](../decisions/0004-keep-node-22-and-pin-vitest-4-with-jsdom-30.md) Node / test-runner versions

Written by the Design stage. This document and the ADRs are the only files this stage changes; everything it
asks of other files is listed under **Changes outside this document** at the end.

## Requirements

Functional (each maps to an `AC-n` in `acceptance.json`):

| Requirement | AC |
|---|---|
| `/` renders an `h1` and two empty text fields "Kilometres" and "Miles" (`role=textbox`, `inputmode="decimal"`), no alert | AC-1 |
| `kmToMiles` / `milesToKm` in `src/lib/convert.ts`; `KM_PER_MILE = 1.609344` is the only conversion constant in `src/` | AC-2 |
| Typing in either field fills the other live with the converted value, rounded for display | AC-3, AC-4, AC-5, AC-9 |
| Display rule: `halfExpand`, ≤ 3 fraction digits, no trailing zeros, no grouping, `.` decimal | AC-3, AC-4, AC-5, AC-9 |
| Empty / whitespace input clears the other field, shows no alert, no `aria-invalid` | AC-6 |
| Invalid text (`abc`, `1e3`, `1.2.3`, `--1`, `1,000.5`, `1,0,0`) → `aria-invalid="true"`, `aria-describedby` → `role="alert"` "Enter a number, for example 12.5", other field cleared | AC-7, AC-10 |
| Negative → "Enter 0 or a positive number" | AC-8 |
| > 1 000 000 000 000 → "Enter a number no larger than 1,000,000,000,000"; exactly 1e12 accepted | AC-9 |
| A single `,` with no `.` is a decimal separator (`1,5` → 1.5) | AC-10 |
| Correcting an invalid value removes the alert and `aria-invalid` and fills the other field | AC-11 |
| No network request beyond the document and static assets; no cookie / storage; no `'use server'`, no `src/app/api/` | AC-12 |
| `pnpm install --frozen-lockfile && typecheck && lint && test -- --coverage && build` exit 0 on Node 22; ≥ 1 `@smoke` Playwright test opens `/`, types "5" in Kilometres, sees "3.107" in Miles | AC-13 |

Non-functional, from `CLAUDE.md` and the PRD constraints:

- Next.js 16 App Router, TypeScript strict (`unknown` + guards, no `any`), Zod 4 at every boundary, pnpm only with
  `"packageManager"` pinned, ESLint flat config, Vitest + React Testing Library, Playwright `@smoke`.
- `src/app/page.tsx` stays a Server Component; the converter is one `'use client'` component.
- Each PR ≤ 400 changed lines excluding lockfiles → two tasks (001 skeleton, 002 converter + tests).
- `.nvmrc` (`22`), `deploy.yml`, `netlify.toml` (absent), Node version: unchanged.
- No personal data anywhere; PII review is not applicable.

Out of scope (PRD non-goals): other units, history, persistence, share links, server action or API route, Tailwind,
design brief, Sentry/PostHog, analytics, i18n beyond the decimal comma.

## Capacity estimates

The page is fully static and every conversion is a few floating-point operations in the browser, so capacity is a
CDN question, not a compute question.

- Traffic: a drill/demo app; design target is "any number of visitors a Netlify CDN edge can serve", which is far
  above anything expected. Zero origin compute per conversion (AC-12).
- Payload: one HTML document (~5–10 kB) plus the Next.js 16 client runtime and one small client component; target
  first-load JS ≤ 120 kB gzipped (Next.js baseline is the floor; the converter adds < 3 kB). Zod 4 is tree-shaken
  into the client bundle (~10–15 kB gzipped for the pieces used); acceptable for a single page, revisit only if a
  bundle budget is introduced.
- Latency: conversion runs synchronously in the `onChange` handler, well under one frame (16 ms) for any input up to
  the 1e12 limit; no debounce is needed.
- Storage: none. Memory: one React state object per page instance.
- Build/CI: `pnpm build` of a one-page app ≈ 20–40 s on an `ubuntu-latest` runner; Vitest suite < 5 s; one Playwright
  chromium smoke test ≈ 10–20 s plus browser install (cached by the workflow).

## APIs

### Network

None. There is one route, `GET /`, statically generated at build time (no dynamic data, no `searchParams`, no
cookies), served as static HTML + assets. There is no server action, route handler, webhook or external call
(AC-12, [ADR 0002](../decisions/0002-convert-on-the-client-with-pure-functions-and-no-server-boundary.md)).
"Authorization is checked server-side on every route" is satisfied vacuously: the route has no user data and no
privileged operation; the PR's security review marks authz and PII "not applicable" with a pointer to AC-12.

### Module API — `src/lib/convert.ts` (the single source of truth)

All exports are pure and side-effect free; this module has no React or DOM imports so it runs identically in Node
(Vitest), jsdom and the browser.

```ts
export const KM_PER_MILE = 1.609344;                 // exact, 1959 international yard-and-pound agreement
export const MAX_DISTANCE = 1_000_000_000_000;      // 1e12, same bound for either unit

export type Unit = 'km' | 'mi';
export function kmToMiles(km: number): number;       // km / KM_PER_MILE, unrounded
export function milesToKm(mi: number): number;       // mi * KM_PER_MILE, unrounded
export function convert(value: number, from: Unit): number; // dispatches to the two above

export type DistanceErrorCode = 'not_a_number' | 'negative' | 'too_large';
export type ParseResult =
  | { kind: 'empty' }                                 // '' or whitespace only: no value, no error
  | { kind: 'ok'; value: number }                      // finite, 0 ≤ value ≤ MAX_DISTANCE
  | { kind: 'error'; code: DistanceErrorCode };
export function parseDistance(raw: string): ParseResult;

export const ERROR_MESSAGES: Readonly<Record<DistanceErrorCode, string>>; // the three exact AC strings
export function formatDistance(value: number): string; // display string per the rounding rule below
```

`parseDistance` grammar and pipeline ([ADR 0001](../decisions/0001-validate-distance-input-with-text-field-and-shared-zod-schema.md)):

1. `raw.trim() === ''` → `{ kind: 'empty' }`. Decided before Zod so that `Number('')` (= `0`) can never be mistaken
   for a value.
2. One Zod 4 schema, `distanceInputSchema`, is the only validator:
   `z.string().trim().regex(DECIMAL_RE)` → `.transform(s => Number(s.replace(',', '.')))` →
   `.pipe(z.number().nonnegative().max(MAX_DISTANCE))`. `DECIMAL_RE = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/`.
   The regex has one optional sign, digits and at most one separator, so `1e3`, `1.2.3`, `--1`, `1,000.5` and
   `1,0,0` all fail at the regex (→ `not_a_number`), `-3` passes the regex and fails `nonnegative` (→ `negative`),
   `1000000000001` fails `max` (→ `too_large`), `1,5` normalises to `1.5`. The regex has no nested quantifiers, so
   matching is linear in input length (no ReDoS).
3. `safeParse` result is mapped to `ParseResult` by issue: a `regex`/`invalid_format` issue → `not_a_number`;
   `too_small` → `negative`; `too_big` → `too_large`. The mapping is exhaustive over the schema's possible issues
   and falls back to `not_a_number` for anything unexpected (defensive, tested). `-0` passes `nonnegative`; it is
   normalised to `0` (`value + 0`) in the `ok` branch so the display never shows "-0".

`formatDistance` ([ADR 0003](../decisions/0003-format-results-with-intl-numberformat-pinned-to-en-us.md)):
`new Intl.NumberFormat('en-US', { maximumFractionDigits: 3, useGrouping: false })` created once at module scope;
default `roundingMode` is `halfExpand`, default `minimumFractionDigits` is 0 so trailing zeros are dropped. Worked
values: 5 km → 3.10685… → `"3.107"`; 26.2 mi → 42.1648128 → `"42.165"`; 1.609344 km → `"1"`; 100000 km →
`"62137.119"`; 1e12 km → `"621371192237.334"` (the AC-9 accepted case; the spec may name this string explicitly,
see scopegate-2 finding).

## Data model

No persisted data: no database, no cookies, no `localStorage`/`sessionStorage`, no URL state (AC-12). The only state
is in memory inside the `Converter` component:

```ts
type ConverterState = { source: Unit; raw: string };   // which field the user last typed in, and exactly what they typed
```

Everything else is derived on each render from `parseDistance(raw)`:

| `parseDistance(raw)` | source field shows | other field shows | alert | `aria-invalid` on source |
|---|---|---|---|---|
| `empty` | `raw` | `''` | none | absent |
| `ok { value }` | `raw` | `formatDistance(convert(value, source))` | none | absent |
| `error { code }` | `raw` | `''` | `ERROR_MESSAGES[code]` | `"true"` |

The derived field is never stored and never re-parsed; the rounded display value cannot feed back into the
computation (PRD constraint; research risk "feedback loop"). The non-source field always has `aria-invalid` absent
and no alert, which gives AC-6/7/8/9/11 for free.

## Components

```mermaid
flowchart LR
  subgraph Browser
    P[src/app/page.tsx\nServer Component, static] --> C[src/components/Converter.tsx\n'use client']
    C --> L[src/lib/convert.ts\npure: parse, convert, format]
  end
  CDN[(Netlify CDN\nstatic HTML + JS)] --> P
```

Trust boundary: the only untrusted input is the string a visitor types; it is validated by `parseDistance` before any
arithmetic. Nothing leaves the browser.

### Task 001 — application skeleton (bootstraps the repo; no converter yet)

Files (all new; the repo has no `package.json` today):

- `package.json`: `"private": true`, `"packageManager": "pnpm@10.<x>.<y>"` (exact version; see Failure modes for
  the `pnpm/action-setup` check), `"engines": { "node": "22.x" }`, scripts exactly as `ci.yml` and `CLAUDE.md`
  name them: `dev` (`next dev`), `build` (`next build`), `start` (`next start`), `typecheck` (`tsc --noEmit`),
  `lint` (`eslint .`), `test` (`vitest run`), `test:e2e` (`playwright test`). Dependencies: `next` (newest 16.x
  stable at implementation time), `react`, `react-dom`, `zod` (^4). Dev: `typescript` (^5), `@types/node` (22,
  matching the runtime), `@types/react`, `@types/react-dom`, `eslint` (version matching `eslint-config-next@16`'s
  support matrix), `eslint-config-next`, `vitest` (^4), `@vitest/coverage-v8` (same major as vitest), `jsdom` (^30),
  `@vitejs/plugin-react`, `vite-tsconfig-paths`, `@testing-library/react`, `@testing-library/dom`,
  `@testing-library/jest-dom`, `@testing-library/user-event`, `@playwright/test`.
- `pnpm-lock.yaml` (generated; excluded from the size gate).
- `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`, `paths: { "@/*": ["./src/*"] }`, `include`
  covers `src`, `tests`, `e2e`, config files; `exclude` `node_modules`, `.next`, `playwright-report`, `test-results`.
- `next.config.ts`: default export with no options (Turbopack is the default in Next.js 16; nothing to configure).
- `eslint.config.mjs`: flat config per the Next.js 16 ESLint docs (`eslint-config-next` core-web-vitals +
  typescript), ignoring `.next/`, `coverage/`, `playwright-report/`, `test-results/`. `next lint` no longer exists;
  `pnpm lint` is `eslint .`.
- `vitest.config.mts`: `plugins: [react(), tsconfigPaths()]`, `test: { environment: 'jsdom', include:
  ['tests/**/*.test.{ts,tsx}'], setupFiles: ['tests/setup.ts'], coverage: { provider: 'v8', include: ['src/**'] } }`.
  `e2e/` is excluded by the `include` glob so Vitest never picks up Playwright specs. No coverage thresholds (CI
  only requires `--coverage` to run).
- `tests/setup.ts`: `import '@testing-library/jest-dom/vitest'`.
- `playwright.config.ts`: `testDir: 'e2e'`, `projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }]`
  (CI passes `--project=chromium`), `use.baseURL = process.env.BASE_URL ?? 'http://localhost:3000'`,
  `webServer` present only when `BASE_URL` is unset: `{ command: 'pnpm dev', url: 'http://localhost:3000',
  reuseExistingServer: !process.env.CI, timeout: 120_000 }`. `pnpm dev` (not `build && start`) keeps the local
  smoke run fast; CI's `e2e-preview` and `deploy.yml` set `BASE_URL`, so they never start a local server.
- `src/app/layout.tsx` (html/body, `lang="en"`, imports `globals.css`), `src/app/page.tsx` (placeholder `h1`
  "Kilometres to miles" until task 002 adds the converter), `src/app/globals.css` (a few plain CSS rules: system
  font stack, max-width column, visible focus ring, error colour). **No Tailwind**: it is a PRD non-goal, the page
  needs ~30 lines of CSS, and leaving it out keeps the scaffold inside the 400-line gate. If scaffolding with
  `create-next-app`, pass `--no-tailwind --src-dir --eslint --app --ts --use-pnpm` and delete the sample assets.
- `e2e/smoke.spec.ts`: one test titled with `@smoke` that opens `/` and asserts the `h1`. Task 002 extends it to
  the AC-13 scenario (type "5" → "3.107").
- `tests/smoke.test.tsx`: renders `page.tsx` and asserts the heading, so `pnpm test -- --coverage` has at least one
  test and does not exit non-zero on an empty suite.
- `.gitignore` (`node_modules`, `.next`, `coverage`, `playwright-report`, `test-results`, `.env*` except
  `.env.example`), `CHANGELOG.md` entry under `## [Unreleased]`.

Estimated size: 250–330 lines excluding the lockfile.

### Task 002 — converter + tests

- `src/lib/convert.ts`: the module API above (~60–80 lines).
- `src/components/Converter.tsx` (`'use client'`): holds `ConverterState`; renders a `<form>` (no submit; `onSubmit`
  prevents default) with two `<label htmlFor>` + `<input type="text" inputMode="decimal" autoComplete="off">`
  pairs, ids `km` and `mi`. `onChange` of field `u` sets `{ source: u, raw: e.target.value }`. The source field's
  `value` is `raw`; the other field's `value` is the derived string (controlled, read from state on every render).
  When the parse result is an error, the source input gets `aria-invalid="true"` and
  `aria-describedby="<id>-error"`, and a `<p id="<id>-error" role="alert">` with the message is rendered directly
  under that field; otherwise neither attribute is set and the `<p>` is not rendered (ARIA21: `aria-describedby`
  only references an element that exists). One alert element at a time, always under the field that caused it.
  Pure presentation otherwise; no `useEffect`, no refs, no timers.
- `src/app/page.tsx`: `export const metadata = { title: 'Kilometres ⇄ miles' }`, renders `<h1>` and `<Converter />`.
  Remains a Server Component (no hooks, no event handlers), so the client boundary is exactly `Converter.tsx`.
- Tests (test plan; the Build/Test stages write them):

| AC | File | Shape |
|---|---|---|
| AC-2 | `tests/lib/convert.test.ts` | `toBe(1.609344)`, `toBeCloseTo(0.621371192237334, 9)`, round-trip `toBeCloseTo(x, 9)` for `{0, 5, 26.2, 1e6}`; a test that greps `src/` for `0.621371` and asserts no match |
| AC-5, AC-9 (format) | `tests/lib/convert.test.ts` | `formatDistance` table: `"1"`, `"62137.119"`, `"0.311"`, `"621371192237.334"`, `-0 → "0"` |
| AC-6–AC-10 (parse) | `tests/lib/convert.test.ts` | `parseDistance` table over every literal string in the ACs → expected `ParseResult` |
| AC-1, AC-3–AC-11 | `tests/components/Converter.test.tsx` | RTL + `userEvent.setup()`: `getByRole('textbox', { name: /kilometres/i })`, `getByRole('alert')`, `toHaveAttribute('aria-invalid', 'true')`, `toHaveAccessibleDescription(...)` |
| AC-12 | `e2e/smoke.spec.ts` (non-smoke test in same file) + `tests/repo.test.ts` | Playwright: collect `page.on('request')` during typing, assert all URLs are same-origin document/`_next` assets; `context.cookies()` empty; `localStorage.length === 0`. Unit: walk `src/` and assert no file starts with `'use server'` and `src/app/api` does not exist |
| AC-13 | `e2e/smoke.spec.ts` (`@smoke`) + CI | Fill Kilometres with "5", `expect(miles).toHaveValue('3.107')` |

Estimated size: 250–350 lines (the component ~80, lib ~70, tests ~150–200). If the tests push the diff past 400,
the AC-12 repo-walk test and the AC-2 grep test move to a third task rather than labelling `large-pr-approved`.

## Failure modes

| Failure | Effect | Mitigation / owner |
|---|---|---|
| Rounded display re-parsed as input (feedback loop: `0.5` km → `"0.311"` mi → re-parsed → `0.5005…` km) | Values drift as the user alternates fields | Single `{source, raw}` state; derived field is never parsed (Data model). RTL test alternates fields and asserts no drift |
| `Number('')` = `0` | Empty field would display "0" in the other field | `empty` branch before Zod; AC-6 test |
| `-0` passes `nonnegative` | Miles shows "-0" | Normalise to `0` in `parseDistance`; unit test |
| Binary-rounding half cases (`x.xxx5` not exactly representable) | A value rounds differently than a human expects | Documented rule (`halfExpand` on the double's exact value); tests use the AC literals only; `toBeCloseTo` for raw numbers |
| Runner locale / ICU differences (`Intl` output varies by locale or missing data) | Tests pass locally, fail in CI or vice versa | Locale pinned to `'en-US'`, no unit style, `useGrouping: false`; Node 22 ships full ICU; the Vitest table test for `formatDistance` catches a divergence immediately |
| Precision above 2⁵³ | Garbage digits for huge inputs | `MAX_DISTANCE = 1e12` (≈ 2⁴⁰) rejected with AC-9 message; 1e12/1.609344 keeps 15 significant digits |
| `pnpm/action-setup` (v6.1.1, no `version:` in `ci.yml`) fails on `packageManager` | `ci / verify` fails before install | Pin `"packageManager": "pnpm@10.x.y"` exactly. The implementer reads the action README at the pinned SHA before choosing the version; if the action demands `version:` or a pnpm ≥ 11 `packageManager`, that is a `ci.yml`/`auto-dev.yml` change for the owner (outside this feature), recorded as a blocker in the task |
| `@vitest/coverage-v8` missing or wrong major | `pnpm test -- --coverage` prompts to install and exits non-zero in CI | Dev dependency pinned to the same major as `vitest`; verified by `devos-verify` |
| Vitest 5 / jsdom 31 require Node ≥ 24 | Install or tests fail on Node 22 | ADR 0004: Vitest 4 + jsdom 30 pinned as `^4` / `^30`; `engines.node = 22.x` |
| Playwright `webServer` started when `BASE_URL` is set | Smoke run against preview/production tries to boot a local server, collides or times out | `webServer` is conditional on `BASE_URL` being unset |
| Hydration mismatch | React warning, flashing fields | Initial state is `{ source: 'km', raw: '' }` on server and client; no `Date`, `Math.random` or locale-dependent markup at render |
| JavaScript disabled | Fields render but nothing converts | Accepted: out of scope for a client-only converter (ADR 0002); the form has no action so nothing is submitted |
| Paste with surrounding whitespace / newline | Would be rejected as not a number | `.trim()` before the regex; test with `" 5 "` |
| Next.js 16 security patches between research and implementation | Known vulnerabilities in the pinned minor | Pin to the newest 16.x at implementation time, not to a version from the research |
| Preview deploy path (`netlify deploy --dir=site` of `.next`) does not match the Next.js adapter flow | `e2e-preview` fails even though the app is correct | Known pipeline gap, out of scope (PRD non-goal, `ci.yml` comment "M4 adapts"); `DEVOS_E2E_PREVIEW` is off by default so `ci / verify` is the gating check |

## Scaling path

Nothing in this design needs to scale: the page is static on a CDN and all work is client-side.

- More traffic: no change (CDN).
- More units (e.g. metres, nautical miles): generalise `convert.ts` to a factor table keyed by `Unit` with metres as
  the pivot; `parseDistance` and `formatDistance` are already unit-agnostic. This is the first extension point and
  needs no architectural change.
- Shareable or persistent values: add URL `searchParams` read by `page.tsx` and passed as initial state; this would
  make the page dynamic and must be a new PRD (AC-12 forbids storage today).
- Server-side conversion or an API for other clients: add a route handler reusing `src/lib/convert.ts` and the same
  Zod schema; ADR 0002 lists the condition that would reopen that decision.
- Bundle budget: if Zod's client-side weight ever matters, `parseDistance` can keep the same signature and swap the
  schema for a hand-written guard; nothing else changes.

## Changes outside this document (not made here)

| What must change | Where | Who / which stage |
|---|---|---|
| Create tasks 001 (skeleton) and 002 (converter + tests) from `docs/tasks/000-template.md` with the file lists and test plan above | `docs/tasks/001-*.md`, `docs/tasks/002-*.md` | Tasks stage |
| Fill `acceptance.json` `test` fields with the file/test names from the test plan | `docs/tasks/km-mile-converter/acceptance.json` | Test/Build stage |
| Optionally name the exact AC-9 accepted string `"621371192237.334"` (scopegate-2 finding) | PRD line 52, `acceptance.json` AC-9 | Spec owner |
| All application, config and test files listed under Components | `package.json`, `src/`, `tests/`, `e2e/`, configs | Build stage (implementer) |
| `## Overview`, `## Data model` ("none") and `## Contracts` ("no network contracts; module API in design doc") sections for this PRD | `docs/architecture.md` | Build stage, task 002 (DoD item 10) |
| Describe the stack, the commands and "static one-page app, no server" | `README.md` | Build stage, task 001 (DoD item 10) |
| `## [Unreleased]` entries for the skeleton and the converter | `CHANGELOG.md` | Build stage, each task |
| Fill the `<placeholders>` (product name, stack) now that the stack is real | `CLAUDE.md` | Owner (template file; not touched by the feature) |
| Learning note + `INDEX.md` line | `docs/learning/` | Finish stage (`/dev:learn-note`) |
| If `pnpm/action-setup` requires `version:` or a pnpm ≥ 11 `packageManager` | `.github/workflows/ci.yml`, `auto-dev.yml` | Owner, only if the implementer's check fails |
| No new env var: `.env.example` and `docs/runbook.md` env table stay unchanged | — | — |
