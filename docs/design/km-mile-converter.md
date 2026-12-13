# System design: kilometre ↔ mile converter (one page)

Date: 2026-12-13 · PRD: [docs/prd/km-mile-converter.md](../prd/km-mile-converter.md) · Acceptance:
`docs/tasks/km-mile-converter/acceptance.json` · Research:
`docs/auto-dev/ad-20261213-0129-a-one-page-app-that/research.md`
Related ADRs: [0001](../adr/0001-nextjs-app-router-on-netlify-adapter.md) stack and hosting path ·
[0002](../adr/0002-vitest-rtl-unit-layer-playwright-smoke.md) test layers ·
[0003](../adr/0003-text-input-with-zod-string-pipeline.md) input validation ·
[0004](../adr/0004-raw-number-state-intl-display-single-constant.md) precision and display ·
[0005](../adr/0005-single-input-with-direction-toggle.md) interaction model
(these five files live in `docs/adr/` until task 001 moves them to `docs/decisions/`, the folder every
other repo document names, and rewrites the five links above to `../decisions/…`; see *Follow-ups*).

This is the first code in the repository. Everything below is new; nothing existing changes except the
placeholder docs named under *Follow-ups in other files*.

## Requirements

Functional (each maps to an AC in the acceptance contract):

| Need | AC |
|---|---|
| Live conversion km → mi and mi → km on route `/`, no submit button | AC-1, AC-2, AC-11 |
| Switching direction re-converts the current value | AC-3 |
| Exact international mile, one constant `1 mi = 1.609344 km`, round trip within `1e-12·x` | AC-4 |
| Reject empty/whitespace (after editing), non-numbers, negatives, `> 1e15`; accept `0`, `1e15`, scientific notation | AC-5 – AC-9 |
| WCAG 3.3.1 error identification: `aria-invalid`, `aria-describedby`, polite atomic live region present at load; `type="text" inputmode="decimal"` | AC-5 – AC-10 |
| Display rule `Intl.NumberFormat('en-US', { maximumFractionDigits: 4 })` + ` mi`/` km` | AC-1, AC-8, AC-9 |

Non-functional:

- Satisfies the pre-existing CI contract without editing it: Node 22 (`.nvmrc`), pnpm selected by the
  `packageManager` field (`ci.yml` calls `pnpm/action-setup` with no `version`, so that field is the only
  place the version can come from), scripts `typecheck`, `lint`, `test` (tolerates `-- --coverage`),
  `build` (emits `.next`), `start`, `test:e2e` honouring `BASE_URL`, a Playwright project named
  `chromium` and tag `@smoke`.
- TypeScript strict, no `any`; Zod at the only boundary (the input field); no server actions, env vars,
  cookies, network calls, persistence, analytics or personal data.
- Deterministic tests: fixed `en-US` locale for display so the expected strings in the ACs hold on every
  CI runner.
- Each PR ≤ 400 changed lines excluding lockfiles, or labeled `large-pr-approved` (see *Components → Tasks*).

Out of scope (PRD non-goals): decimal-comma input, thousands separators in input, other units, history,
sharing links, static export, changes to `ci.yml`/`deploy.yml`.

## Capacity estimates

The page is prerendered at build time (a `'use client'` component with no dynamic data becomes static
HTML + a client bundle); the Netlify adapter serves it from the CDN and no function executes per request.
Expected traffic is a handful of visitors per day (this is an autonomy drill), so capacity is bounded
by the asset size, not by compute:

- Server work per request: 0 (static HTML; adapter edge/CDN only).
- Client: one conversion per keystroke, O(1) arithmetic plus one `safeParse` and one `Intl.format`; well
  under 1 ms, so no debouncing is needed.
- Bundle: React + Next runtime (≈ 90 kB gzipped) + Zod 4 (≈ 15 kB gzipped; a tree-shaken `zod/mini`
  import is an option if a later task cares) + < 2 kB of app code. One `Intl.NumberFormat` instance
  created once at module level, not per render.
- Storage: none. Logs: none beyond host access logs.

## APIs

No HTTP API, server action or route handler. The only contract is the pure module and the page.

### `src/lib/convert.ts` (pure, no DOM, 100 % unit-tested)

```ts
export const KM_PER_MILE = 1.609344;                 // NIST SP 811 B.9; the single constant
export const MAX_DISTANCE = 1e15;                    // inclusive upper bound
export const MAX_DISTANCE_MESSAGE = 'Distance must be 1,000,000,000,000,000 or less' as const;
export type Direction = 'kmToMi' | 'miToKm';
export function kmToMiles(km: number): number;       // km / KM_PER_MILE
export function milesToKm(mi: number): number;       // mi * KM_PER_MILE  (milesToKm(1) === 1.609344 exactly)
export function convert(value: number, direction: Direction): number;

export const distanceSchema: z.ZodType<number, string>;   // see ADR-0003 for the pipeline
export type ParseResult =
  | { ok: true; value: number }
  | { ok: false; message: DistanceError };
export type DistanceError =
  | 'Enter a distance' | 'Enter a number' | 'Distance cannot be negative'
  | typeof MAX_DISTANCE_MESSAGE;
export function parseDistance(raw: string): ParseResult;   // safeParse + first issue message → ParseResult

export function formatDistance(value: number, unit: 'mi' | 'km'): string; // Intl en-US, max 4 fraction digits, then ` mi`/` km`
```

`distanceSchema` (V1 from the PRD): `z.string().trim()` → `.min(1, 'Enter a distance')` →
`.regex(/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/, 'Enter a number')` → `.transform(Number)` →
`.pipe(z.number().nonnegative('Distance cannot be negative').max(MAX_DISTANCE, MAX_DISTANCE_MESSAGE))`
→ `.transform((n) => (Object.is(n, -0) ? 0 : n))`. The `-0` normalisation closes the scope-gate finding
(`"-0"` otherwise renders `-0 mi`; verified on Node 24 with the display rule). Never `z.coerce.number()`.

`parseDistance` maps the *first* Zod issue to a `DistanceError`; the four messages are the only strings
the UI shows, so the union type keeps the component and the tests honest. The upper-bound message is typed
once as the `const` literal `MAX_DISTANCE_MESSAGE` (so it is a member of the union without a cast, and is
the Zod `max` message); it is *not* built at runtime from the formatter, which would yield a plain
`string`. The bound and the text are kept in step by one unit test in `tests/convert.test.ts`:
`formatDistance(MAX_DISTANCE, 'km') === '1,000,000,000,000,000 km'` and `MAX_DISTANCE_MESSAGE` contains
that same digit group — change either and the test fails.

### Page `/` (`src/app/page.tsx` → renders `src/app/converter.tsx`, `'use client'`)

Accessible contract (what tests query, nothing else is promised):

| Element | Role / attributes |
|---|---|
| `<h1>` | text `Kilometres ↔ miles` |
| `<input id="distance">` | label `Distance`; `type="text"`, `inputmode="decimal"`, `autocomplete="off"`, `aria-describedby="distance-error"`; `aria-invalid="true"` only when an error is shown, otherwise the attribute is absent |
| `<fieldset>` with `<legend>Direction</legend>` | two radios labelled `Kilometres to miles` (default checked) and `Miles to kilometres` |
| `<p id="distance-error">` | always in the DOM, `aria-live="polite"`, `aria-atomic="true"`; empty unless an error is shown |
| `<output for="distance" role="status">` | formatted result, or empty when there is an error or the field is pristine |

Note on `aria-describedby`: it points at the message element permanently (the element is always present
and empty when there is no error), which satisfies the error rule in AC-5–AC-8 and costs nothing when
valid; screen readers skip an empty description.

## Data model

No persistence, no tables, no cookies, no `localStorage`. Component state only:

```ts
type State = { raw: string; direction: Direction; touched: boolean };
```

- `raw` is the untouched string from the input (never parsed into state; state holds the raw string, the
  parsed number is derived on render — the PRD's "state holds the raw number" is satisfied because the
  derived number is never rounded before display).
- `touched` becomes `true` on the first `input` event and never resets; it separates AC-10 (pristine
  empty field: no message, no `aria-invalid`) from AC-5 (emptied after editing: `Enter a distance`).
- Derived per render: `parsed = parseDistance(raw)`; `showError = touched && !parsed.ok`;
  `result = parsed.ok ? formatDistance(convert(parsed.value, direction), direction === 'kmToMi' ? 'mi' : 'km') : ''`.
  Changing `direction` re-derives the result from the same `raw` (AC-3) with no second code path.

## Components

```mermaid
flowchart LR
  subgraph Browser
    page["src/app/page.tsx (server shell, metadata)"] --> conv["src/app/converter.tsx ('use client')"]
    conv --> lib["src/lib/convert.ts (pure: schema, factor, format)"]
  end
  build["pnpm build → .next"] --> netlify["Netlify (OpenNext adapter, auto-detected; deploy.yml, owner only)"]
  netlify -- static HTML + JS --> Browser
```

Trust boundary: the only untrusted input is the text field; it crosses into typed code solely through
`distanceSchema`. There is no server side to authorise.

Files the feature introduces (scaffold files listed under task 001):

| Path | Responsibility |
|---|---|
| `src/lib/convert.ts` | constant, conversions, `distanceSchema`, `parseDistance`, `formatDistance` |
| `src/app/layout.tsx` | html/body shell, `metadata` title |
| `src/app/page.tsx` | server component that renders `<Converter />` (keeps the route prerenderable) |
| `src/app/converter.tsx` | the `'use client'` form described under *APIs → Page* |
| `tests/convert.test.ts` | AC-4 plus every schema branch (AC-5–AC-9 at the module level) and the `MAX_DISTANCE` ↔ `MAX_DISTANCE_MESSAGE` consistency test |
| `tests/converter.test.tsx` | RTL: AC-1, AC-2, AC-3, AC-5–AC-10 through the DOM contract |
| `e2e/smoke.spec.ts` | AC-11, `{ tag: '@smoke' }`, project `chromium` |

Tasks (the implementer creates `docs/tasks/NNN-*.md` from `000-template.md`; numbering is theirs):

- **Task 001 — scaffold**: `package.json` with `"packageManager": "pnpm@<exact version, e.g. 10.x.y>"`
  (required: `ci.yml`, `staging.yml` and `deploy.yml` call `pnpm/action-setup` without a `version`
  input, so it reads this field and fails the job if it is missing) and `"engines": { "node": ">=22.12" }`
  (documents the Vitest 5 floor; optional), scripts `dev`, `build: next build`, `start: next start`,
  `typecheck: tsc --noEmit`, `lint: eslint .`, `test: vitest run`, `test:e2e: playwright test`;
  `pnpm-lock.yaml`; `tsconfig.json` (strict); `next.config.ts` (no `output: 'export'`; drop anything
  `create-next-app` generated that the app does not use); `eslint.config.mjs` (flat config,
  `eslint-config-next/core-web-vitals` + `/typescript`); `vitest.config.mts` (`environment: 'jsdom'`,
  setup file importing `@testing-library/jest-dom/vitest`, coverage provider v8); `playwright.config.ts`
  (`baseURL: process.env.BASE_URL ?? 'http://localhost:3000'`, project `chromium`, and — only when
  `BASE_URL` is unset — `webServer: { command: 'pnpm build && pnpm start', url: 'http://localhost:3000',
  reuseExistingServer: !process.env.CI }`, so AC-11 runs against the built app locally and in the
  `e2e-smoke` job, while `deploy.yml` with `BASE_URL` set starts nothing); `src/app/layout.tsx`, a
  placeholder `src/app/page.tsx`, one trivial unit test and one `@smoke` e2e so every CI step runs green;
  `git mv docs/adr/000[1-5]-*.md docs/decisions/` (numbers kept; `docs/decisions/` holds only the
  template so nothing clashes) and the five link rewrites at the top of this file. Also the doc
  follow-ups listed below that describe the stack. Expected to exceed 400 lines even without the
  lockfile → label `large-pr-approved` (configs are not splittable without breaking CI in between).
- **Task 002 — converter feature**: `src/lib/convert.ts`, `src/app/converter.tsx`, real `page.tsx`, the three
  test files, `CHANGELOG.md` entry, learning note + `INDEX.md` line. Estimated ≈ 300 lines, inside the gate.

Dependency pins the scaffold task must respect (research risks): latest Next 16.x ≥ 16.4.5 (advisory);
Vitest 5 (Node ≥ 22.12, which `setup-node` resolves from `.nvmrc`); jsdom pinned to a release whose
`engines` include 22.x (e.g. 30.1, `^22.22.2`); ESLint 9/10 with `eslint-config-next@16`; TypeScript 6 API
(not 7) for `typescript-eslint`; `zod@^4`; do not pin `@netlify/plugin-nextjs`.

### Follow-ups in other files (named here, not edited by this design)

| File | Change | Task |
|---|---|---|
| `CLAUDE.md` | Replace the stack placeholders: Next.js 16 App Router, TypeScript strict, Zod 4, Vitest + RTL, Playwright, Netlify; no database, no auth; local database row → "none" | 001 |
| `docs/architecture.md` | Add a "km-mile-converter" section: the mermaid above, "Data model: none", contract = `distanceSchema` | 001 (stack) / 002 (contract) |
| `README.md` | What the app does, `pnpm install --frozen-lockfile`, `pnpm dev`, verify and e2e commands | 001 |
| `docs/runbook.md` | Environment variables table: only `BASE_URL` (CI-injected, e2e only); migrations: none. Release section: "the Sentry release step in `deploy.yml` needs a Sentry project (`SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` on the `production` environment) or an owner-made workflow change; no app code depends on it". Incidents: no Sentry SDK in the app; first check is the Netlify deploy log | 001 |
| `docs/prd/km-mile-converter.md` | Record the `-0` rule in the V1 constraint (line 86): `"-0"` is valid and displays `0 mi`/`0 km`; add `-0` to AC-9 and to `acceptance.json` | 002 (spec amendment in the same PR, test included) |
| `docs/adr/000[1-5]-*.md` → `docs/decisions/` | Decided: move, do not re-point. `git mv` the five ADRs into `docs/decisions/` keeping their numbers, then rewrite the five *Related ADRs* links in this design to `../decisions/…`. `CLAUDE.md`, the PR template, `docs/architecture.md` and the learning-note template already say `docs/decisions/`, so moving five files touches less than editing four references to a second folder | 001 |

## Failure modes

| Failure | Effect | Detection | Mitigation |
|---|---|---|---|
| `package.json` lacks `packageManager` | `pnpm/action-setup` (called with no `version` in `ci.yml`, `staging.yml`, `deploy.yml`) errors "No pnpm version is specified" → `verify`, `build` and `e2e-smoke` red before install | First CI run of task 001; locally `corepack`/pnpm warns on mismatch | Set `"packageManager": "pnpm@<exact>"` in task 001 and keep it in step with the lockfile's pnpm; never add a `version` input to the workflows |
| `deploy.yml` runs `@sentry/cli releases new` after every production deploy, but the app has no Sentry SDK and no Sentry project is configured | The Sentry step fails after the site is already live → the run shows red although the deploy and smoke succeeded | `gh run watch` on the first Gate 4 dispatch | Owner-only: create a Sentry project and set the three `production` environment secrets/vars, or edit `deploy.yml` (Gate 4 file, not touched by any task). The app code stays Sentry-free; the runbook follow-up above records this |
| `pnpm test -- --coverage` forwards the literal `--` to Vitest | `--coverage` becomes a file filter → "no test files found", CI `verify` red | First CI run of task 001 | Expected to be stripped (npm-compatible form). If not, change the script, never the workflow: `"test": "vitest run --coverage"` and have `devos-verify` call the same script |
| jsdom/Vitest `engines` reject the Node 22.x that `setup-node` resolves | `pnpm install` warning or runtime error | `pnpm install` output locally under Node 22 | Pin jsdom to a 22-compatible release; bumping `.nvmrc` to 24 is a separate owner PR because `ci.yml`/`deploy.yml` read it |
| `create-next-app` enables Cache Components or other defaults | `next build` warnings/errors unrelated to the feature | `pnpm build` in task 001 | Delete generated config the page does not need; the page is a client component and prerenders either way |
| User types `1,5` or a locale decimal comma | Rejected with `Enter a number` by design (PRD non-goal) | AC-6 test | Message tells the user what is wrong; V3 (comma normalisation) reopens as a spec change, not a bug |
| `-0` entered | Would display `-0 mi` | Unit test for `"-0"` → `0` in task 002 | `Object.is(n, -0) ? 0 : n` transform in the schema |
| Values near `1e15` lose binary precision in the last digit | Display shows e.g. `621,371,192,237,333.9` (shortest round-trip digits) | AC-8 fixes the expected string | Bound chosen so magnitudes stay far below 2^53; no decimal arithmetic needed |
| `aria-invalid` left as `"false"` string vs absent | Some AT read "invalid: false" | AC-9/AC-10 accept absent or `"false"`; design uses absent | Render `aria-invalid={showError || undefined}` |
| Preview smoke job (`DEVOS_E2E_PREVIEW`) deploys `.next` with `netlify deploy --dir` | Adapter output is not a static dir; preview would 404 | Job is disabled; the `ci.yml` comment says M4 adapts it | Out of scope for this feature; `test:e2e` already honours `BASE_URL` so nothing in the app blocks M4 |
| Netlify adapter security advisory (middleware) | Not exposed: the app has no middleware/proxy | Dependabot/Netlify changelog | Keep Next ≥ 16.4.5 and let Netlify auto-apply the adapter version |

## Scaling path

Nothing needs to scale: the page is static and all computation is client-side, so cost and latency are
flat with traffic. If the product grows, the seams are already in place: more units become more entries
in `convert.ts` (one constant each, same schema), i18n means swapping the fixed `en-US` formatter for the
visitor's locale (and then deciding V3 for input), and any server-side need (sharing links, history)
would add a route handler validated by the same `distanceSchema`. None of these are planned.
