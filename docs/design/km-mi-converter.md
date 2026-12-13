# Design: one-page kilometres ⇄ miles converter

Date: 2026-12-13 · PRD: [docs/prd/km-mi-converter.md](../prd/km-mi-converter.md) ·
Acceptance: `docs/tasks/km-mi-converter/acceptance.json` (AC-1..AC-13) ·
Research: `docs/auto-dev/ad-20261213-0036-a-one-page-app-that/research.md` ·
ADRs: [0001](../decisions/0001-bootstrap-on-nextjs-16-app-router-default-output.md),
[0002](../decisions/0002-validate-distance-with-a-pure-parser-on-a-text-input.md),
[0003](../decisions/0003-format-results-with-intl-numberformat-at-the-ui-edge.md),
[0004](../decisions/0004-one-value-field-with-a-direction-control.md)

The repository has no application code, so this design is also the project bootstrap: it fixes the
toolchain that `CLAUDE.md`, `ci.yml` and `deploy.yml` already assume, then adds one page. There is no
server-side logic, no persistence and no network call; the whole feature is one pure module, one
client component and the tests around them.

## Requirements

Functional (each maps to an acceptance item; the test plan is in [Components](#components)):

| Need | AC | Design answer |
|---|---|---|
| Page at `/` with h1, `Distance` text field (`type="text"`, `inputmode="decimal"`), direction control defaulting to `km → mi`, empty result region, no error | AC-1 | `src/app/page.tsx` (Server Component) renders the heading and `<Converter />` |
| Live conversion on every change, no submit button, whitespace trimmed | AC-2, AC-3 | Controlled input; result derived during render from `parseDistance(raw)` |
| Switching direction re-converts the current value | AC-4 | Direction is state; the result is a pure function of `(raw, from)` |
| Exact factor `1 mi = 1.609344 km`, reverse is division, literal appears once | AC-5 | `MI_IN_KM` constant; `miToKm = v * MI_IN_KM`, `kmToMi = v / MI_IN_KM` |
| `Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 })`, `halfExpand`, `<number> <unit>` | AC-6 | `formatDistance(value, unit)` |
| Empty/whitespace → no value, no error, no `aria-invalid` | AC-7 | Parser rule 1 → `{ kind: "empty" }` |
| Four ordered rejection rules with fixed message text | AC-8..AC-11 | Parser rules 2–5 (below) |
| Error element referenced by `aria-describedby`; `aria-invalid="true"` only while invalid; error element removed on fix | AC-8, AC-12 | Conditional error `<p id="distance-error">`; attributes set to `undefined` when valid |
| Result region always mounted, `aria-live="polite"` | AC-2, AC-7..AC-12 | `<output aria-live="polite">` rendered unconditionally, empty string when there is no value |
| Clean-checkout verify + `@smoke` E2E against Playwright `webServer` | AC-13 | `package.json` scripts and configs in [Components](#components) |

Non-functional:

- Accessibility: WCAG 2.2 SC 3.3.1 and 3.3.3 (research F10): every message names the fix; ARIA21
  pattern (`aria-invalid` + `aria-describedby`); error announced without stealing focus.
- Determinism: locale pinned to `en-GB`; no `toFixed`; no dependence on the machine locale in
  code or tests.
- Privacy: inputs are synthetic numbers; nothing is stored or sent anywhere. No new env var.
- Constraints from `CLAUDE.md` and the PRD: TypeScript strict with no `any`; pnpm only; Client
  Component limited to the form; no edits to `ci.yml`/`deploy.yml`. The 400-line `ci / size`
  limit is already exceeded by this branch's docs alone (1,332 added lines before any code), so
  the PR ships under `large-pr-approved`, applied by the owner before Integrate (decision in
  [Failure modes](#failure-modes), FM-11).

Resolved ambiguity (scope-gate round 3, non-blocking): the PRD's parsing rule 2 reads literally as
"negative *and* non-zero", which would send `-0` to rule 4 and reject it, while AC-10 requires `-0` →
`0 mi`. This design implements rule 2 as one rule with two outcomes (negative pattern matched →
zero ⇒ value `+0`, otherwise the negative-distance error). AC-10's test is the oracle;
`acceptance.json` does not change. The PRD wording (lines 34–35) should be aligned by whoever next
edits the spec (Finish stage or the owner); it is not edited here.

## Capacity estimates

Nothing scales with usage: the page is a static HTML shell plus one JS bundle served by the host's
CDN, every conversion is one floating-point multiply or divide in the visitor's browser, and no
request reaches a server after the initial page load. Expected payload is one route (~100 KB
gzipped including the Next.js/React runtime, well under any budget for a single page); the parser
and formatter run in microseconds per keystroke, so no debouncing is needed. The only "capacity"
limit is the input domain: `0 ≤ value ≤ 1e12`, whose largest product `1.609344e12` is far below
`Number.MAX_SAFE_INTEGER` (≈ 9.007e15), so no precision cliff is reachable through valid input.

## APIs

There is no HTTP API, route handler or server action (PRD non-goal; ADR 0002). The only contract
is the module API of `src/lib/conversion.ts`, which the component, the unit tests and the E2E
expectations all depend on.

```ts
// src/lib/conversion.ts — pure, no React, no DOM, no I/O.
export const MI_IN_KM = 1.609344;          // NIST SP 811 B.8; the ONLY place this literal appears
export const MAX_DISTANCE = 1_000_000_000_000;

export type Unit = "km" | "mi";

export const PARSE_ERRORS = {
  negative:   "Distance cannot be negative",
  comma:      "Use a dot as the decimal separator, for example 1.5",
  notANumber: "Enter a number such as 12.5",
  tooLarge:   "Enter a distance of at most 1,000,000,000,000",
} as const;
export type ParseErrorMessage = (typeof PARSE_ERRORS)[keyof typeof PARSE_ERRORS];

export type ParseResult =
  | { kind: "empty" }
  | { kind: "value"; value: number }        // finite, ≥ 0 (never -0), ≤ MAX_DISTANCE
  | { kind: "error"; message: ParseErrorMessage };

export function parseDistance(raw: string): ParseResult;
export function kmToMi(km: number): number; // km / MI_IN_KM
export function miToKm(mi: number): number; // mi * MI_IN_KM
export function otherUnit(unit: Unit): Unit;
export function convert(value: number, from: Unit): number; // from === "km" ? kmToMi : miToKm
export function formatDistance(value: number, unit: Unit): string; // "<number> <unit>"
```

`parseDistance` algorithm (PRD "Parsing (F6)", with the `-0` ambiguity resolved; first match wins):

```
text = raw.trim()
1. text === ""                                   → { kind: "empty" }
2. /^-(\d+(\.\d*)?|\.\d+)$/.test(text)            → Number(text) === 0 ? { value: 0 }  // +0, not -0
                                                    : { error: negative }
3. /^\d+,\d{1,2}$/.test(text)                     → { error: comma }
4. !/^(\d+(\.\d*)?|\.\d+)$/.test(text)            → { error: notANumber }
5. Number(text) > MAX_DISTANCE                    → { error: tooLarge }   // also catches Infinity from huge digit strings
6. otherwise                                      → { value: Number(text) }
```

Both regexes are linear (no nested quantifiers), so arbitrarily long input cannot cause
catastrophic backtracking. Rule 2 must return the literal `0`, not `Number(text)`, because
`Number("-0")` is `-0` and `Intl.NumberFormat` would render it as `-0 mi` (FM-1).

`formatDistance` is `new Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 }).format(value) + " " + unit`
(default `minimumFractionDigits: 0`, default `roundingMode: "halfExpand"`); the formatter instance
is created once at module scope. Worked values (AC-6): `1609.344 → "1,609.344 km"`,
`0.62137 → "0.621 mi"`, `1.2427 → "1.243 mi"`, `0.0625 → "0.063 km"` (exact binary tie, rounds
away from zero), `0 → "0 mi"`.

Numeric contract (AC-5): `miToKm(1) === 1.609344` exactly (one multiply by the constant);
`|kmToMi(1.609344) − 1| ≤ 1e-12`; round-trip `|kmToMi(miToKm(x)) − x| ≤ 1e-12 · max(1, |x|)`. A
multiply followed by a divide by the same double is within 1 ulp of the input, so the relative
bound holds with large margin for every sample up to `1e12`. The reverse constant `0.621371…` is
never typed anywhere (research F1).

## Data model

No database, table, cookie, URL parameter or local storage: the app persists nothing. The only
state is in the client component and is reset on reload:

| Field | Type | Owner | Notes |
|---|---|---|---|
| `raw` | `string` | `useState` in `Converter` | Exactly what the visitor typed (untrimmed) so the field never "fights" the user |
| `from` | `Unit` (`"km" \| "mi"`) | `useState` in `Converter` | Source unit; default `"km"` (= `km → mi`) |
| `parsed` | `ParseResult` | derived each render | `parseDistance(raw)` — not stored, no `useEffect` |
| `resultText` | `string` | derived each render | `parsed.kind === "value" ? formatDistance(convert(parsed.value, from), otherUnit(from)) : ""` |
| `errorText` | `string \| undefined` | derived each render | `parsed.kind === "error" ? parsed.message : undefined` |

Deriving instead of storing guarantees AC-4 (changing `from` re-converts) and AC-12 (fixing the
value removes the error) without any synchronisation code.

## Components

Runtime components (one trust boundary: the browser; nothing it sends is trusted by anything
because nothing receives it):

```
Browser ──GET /──▶ Netlify (Next.js adapter) ──▶ prerendered page.tsx (Server Component, static)
   │                                              └─ hydrates src/app/_components/converter.tsx ("use client")
   └─ every keystroke: parseDistance → convert → formatDistance   (src/lib/conversion.ts, pure)
```

Files the Build stage creates (all new; the repo currently has none of them):

| Path | Role |
|---|---|
| `src/app/layout.tsx` | Root layout, `<html lang="en">`, metadata title; imports `globals.css` |
| `src/app/page.tsx` | Server Component: `<main><h1>Kilometres ⇄ miles</h1><Converter /></main>`; no `"use client"` |
| `src/app/_components/converter.tsx` | The only Client Component (`"use client"`). Private folder (`_components`) so it is never a route segment and no new top-level directory is added to the `CLAUDE.md` layout |
| `src/app/globals.css` | Minimal styling (readable widths, visible focus ring). The error cue is CSS-only: `.error { border-left: 3px solid; font-weight: 600; color: … }` — a border and weight, not a text prefix, so colour is not the only cue (WCAG 1.4.1) and **no text is added to the DOM**: the `<p>` text equals `PARSE_ERRORS.*` exactly (AC-8..AC-11). No `::before` with text `content`, no icon glyph. No Tailwind (ADR 0001) |
| `src/lib/conversion.ts` | Pure module above |
| `scripts/strip-dashdash.mjs` | **Conditional** (only if U1 resolves "pnpm passes `--` through", see FM-9): ~10-line Node wrapper that drops a leading `--` from `process.argv` and spawns the named bin. New top-level folder; `CLAUDE.md` Layout gains a `scripts/` line (owner, outside-changes table) |
| `tests/conversion.test.ts` | Unit: AC-5, AC-6, parser table for the pure part of AC-7..AC-11 |
| `tests/converter.test.tsx` | Component (jsdom + Testing Library + user-event): AC-1..AC-4, AC-7..AC-12 |
| `tests/setup.ts` | `import "@testing-library/jest-dom/vitest"` |
| `e2e/smoke.spec.ts` | Playwright, one test tagged `@smoke`: AC-2 happy path and AC-8 error path (AC-13) |
| `package.json`, `pnpm-lock.yaml` | Scripts and pins below |
| `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.mts`, `playwright.config.ts`, `.gitignore` | Toolchain config |

Converter markup contract (what the component and E2E tests select on):

```html
<label for="distance">Distance</label>
<input id="distance" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"
       value={raw}
       aria-invalid={errorText ? "true" : undefined}          <!-- attribute absent when valid (AC-7, AC-12) -->
       aria-describedby={errorText ? "distance-error" : undefined} />
{errorText && <p id="distance-error" class="error">{errorText}</p>}   <!-- unmounted when valid (AC-12); text node is exactly errorText, nothing else -->

<label for="direction">Direction</label>
<select id="direction" value={from}>                            <!-- native select: keyboard + SR support for free -->
  <option value="km">km → mi</option>
  <option value="mi">mi → km</option>
</select>

<output id="result" for="distance direction" aria-live="polite">{resultText}</output>  <!-- always mounted -->
```

No `<form>` element: there is nothing to submit, and omitting it prevents Enter from navigating.
`<output>` has the implicit `status` role, so tests select it with `getByRole("status")`; the
explicit `aria-live="polite"` attribute is still set because AC-2 asserts it. The error `<p>` is
deliberately *not* a live region (it mounts and unmounts); screen readers reach it through
`aria-describedby` when the field is re-announced, which is the ARIA21 pattern the PRD chose.
The `<p>` contains the message string and nothing else — no prefix text, no child element, no
CSS-generated text — so `document.getElementById("distance-error").textContent` is
character-for-character one of the `PARSE_ERRORS` values; the non-colour visual cue lives entirely
in `globals.css` (border + weight) and the component test asserts the exact text (test plan below).

Toolchain contract (`package.json`), fixed by ADR 0001:

| Script | Command | Why this form |
|---|---|---|
| `dev` | `next dev` | Turbopack default in Next 16; no flag |
| `build` | `next build` | Produces `.next`, which `ci.yml preview-build` uploads |
| `start` | `next start` | Used by Playwright `webServer` |
| `typecheck` | `next typegen && tsc --noEmit` | `next-env.d.ts` is generated; AC-13 runs `typecheck` before `build` on a clean checkout (FM-8) |
| `lint` | `eslint .` | `next lint` was removed in Next 16 (research F2) |
| `test` | `vitest run` | Single run. Callers append `-- --coverage` (`ci.yml`, AC-13); whether the `--` reaches Vitest is U1, handled by FM-9 |
| `test:e2e` | `playwright test` | Callers differ: `ci.yml` (`e2e-preview`) and AC-13 append `-- --project=chromium --grep @smoke`; `deploy.yml` (line 36) appends only `-- --grep @smoke` with **no project filter**. Both must select the same single test, so `playwright.config.ts` defines **exactly one project, named `chromium`** (`deploy.yml` installs only chromium; a second project would run with a missing browser there). U1 applies here too: FM-9 |
| `packageManager` | `pnpm@10.<exact>` | `pnpm/action-setup` without a `version` input requires an exact pin (research F12) |

Dependencies: `next@16`, `react@19`, `react-dom@19`; dev: `typescript@5`, `@types/node`,
`@types/react`, `@types/react-dom`, `eslint@9`, `eslint-config-next@16`, `vitest@5` (`@4` if the
Node 22.x that `.nvmrc` resolves to is below Vitest 5's floor), `@vitest/coverage-v8` (same major),
`@vitejs/plugin-react`, `vite-tsconfig-paths`, `jsdom` (pinned per U2: 31 if its `engines` range
admits the resolved Node 22.x, else 29), `@testing-library/react`, `@testing-library/dom`,
`@testing-library/jest-dom`, `@testing-library/user-event`, `@playwright/test`. No Zod (ADR 0002),
no Tailwind, no decimal library, no fast-check. Exact versions are whatever the lockfile records at
install time; the implementer checks each against the official docs, not memory.

Config essentials (the implementer owns the details; these are the points that decide AC-13):

- `vitest.config.mts`: `plugins: [tsconfigPaths(), react()]`, `test.environment: "jsdom"`,
  `test.include: ["tests/**/*.test.{ts,tsx}"]` (so `e2e/*.spec.ts` is never collected, FM-7),
  `test.setupFiles: ["tests/setup.ts"]`, `coverage.provider: "v8"`, `coverage.include: ["src/**"]`,
  no thresholds (PRD out of scope).
- `playwright.config.ts`: `testDir: "e2e"`, `projects: [{ name: "chromium", use: devices["Desktop Chrome"] }]`
  and no other project (constraint: `ci.yml`/AC-13 filter with `--project=chromium`, `deploy.yml`
  filters by nothing and installs only chromium, so any extra project would either be skipped in
  one caller or fail for a missing browser in the other), `use.baseURL = process.env.BASE_URL ?? "http://localhost:3000"`, and
  `webServer` only when `BASE_URL` is unset: `{ command: "pnpm start", url: "http://localhost:3000",
  reuseExistingServer: !process.env.CI, timeout: 120_000 }`. `pnpm start` is correct because every
  flow that runs `test:e2e` locally (AC-13, `devos-verify`, `deploy.yml`) builds first.
- `eslint.config.mjs`: flat config importing `eslint-config-next/core-web-vitals` and
  `eslint-config-next/typescript`; global ignores `.next/`, `coverage/`, `playwright-report/`,
  `test-results/`, `next-env.d.ts`. No `eslint` key in `next.config.ts` (it is an error in 16).
- `tsconfig.json`: `strict: true`, `paths: { "@/*": ["./src/*"] }`, includes `tests/**` and
  `e2e/**` so `typecheck` covers them; `types` includes `@testing-library/jest-dom/vitest` (or the
  setup-file import provides it; whichever the current Testing Library docs state).
- `.gitignore`: `node_modules/`, `.next/`, `coverage/`, `playwright-report/`, `test-results/`,
  `next-env.d.ts`, `.env*` except `.env.example`.

Test plan (every AC has a test; `acceptance.json` `test` fields are filled by the test-engineer
when the files exist):

| AC | File | Assertion sketch |
|---|---|---|
| AC-1 | `tests/converter.test.tsx` + `e2e/smoke.spec.ts` | h1 present; textbox named "Distance" with `type`/`inputmode`; combobox named "Direction" has value `km`; status region text `""`; no `#distance-error` |
| AC-2, AC-3 | `tests/converter.test.tsx` | `user.clear` + `user.type` each sample; `expect(status).toHaveTextContent(/^62\.137 mi$/)` etc. |
| AC-4 | `tests/converter.test.tsx` | type `100`, `selectOptions(direction, "mi")`, status reads `160.934 km` |
| AC-5 | `tests/conversion.test.ts` | exact `toBe(1.609344)` for `miToKm(1)`; `Math.abs(...) <= 1e-12` and relative round-trip bound; `readFileSync("src/lib/conversion.ts")` and `match(/1\.609344/g).length === 1`; `MI_IN_KM === 1.609344` |
| AC-6 | `tests/conversion.test.ts` | five exact string equalities |
| AC-7..AC-11 | `tests/conversion.test.ts` (parser table, `it.each`) + `tests/converter.test.tsx` (DOM: error text, `aria-invalid`, `aria-describedby` → `#distance-error`, status empty) | `-0`, `1000000000000` accepted; `1000000000001`, `1000000000000.5` rejected. For each of the four messages the component test asserts **exact** text, not a substring: `expect(screen.getByText(PARSE_ERRORS.negative).textContent).toBe(PARSE_ERRORS.negative)` (or `toHaveTextContent(new RegExp("^" + escape(msg) + "$"))`), and that `input.getAttribute("aria-describedby")` is the id of that very element |
| AC-12 | `tests/converter.test.tsx` | type `abc`, assert error, clear, type `5`, assert error gone, `aria-invalid` absent, status `3.107 mi` |
| AC-13 | `e2e/smoke.spec.ts` (`test("converts and validates @smoke", …)`) + the command sequence itself in `ci / verify` and the local run | `goto("/")`, fill `100` → status `62.137 mi`; fill `abc` → error text visible |

## Failure modes

| # | Failure | Effect | Mitigation (where) |
|---|---|---|---|
| FM-1 | Parser returns `-0` for `-0` / `-0.0` / `-.0` | `formatDistance` renders `-0 mi`; AC-10 fails | Rule 2 returns the literal `0`; unit test asserts `Object.is(value, 0)` |
| FM-2 | The literal `1.609344` is repeated in a JSDoc comment, a test fixture inside the module, or a reverse constant | AC-5 "exactly once" fails; drift between directions | Comment says "NIST factor, see ADR 0001/F1" without the digits; reverse direction is division by `MI_IN_KM` |
| FM-3 | Float artefacts in `km → mi` (`100 / 1.609344 = 62.13711922…`) | Raw value is not a terminating decimal | Formatting at 3 fraction digits hides it; tests use string equality on formatted output and tolerances on raw numbers (research R4) |
| FM-4 | Result/`aria-live` region unmounted while empty or invalid | Screen readers stop announcing after the first error | `<output>` always rendered; AC-7..AC-12 assert "present and empty" |
| FM-5 | `aria-invalid="false"` or `aria-describedby=""` left on a valid field | AC-7/AC-12 fail ("no attribute"); noisy SR output | Attributes set to `undefined` so React omits them |
| FM-6 | Huge digit strings (`"1" + 400 zeros`) or thousands of decimals | `Number()` → `Infinity` or underflow to `0` | Rule 5 (`Infinity > MAX_DISTANCE`) rejects; underflow yields a legitimate `0 mi`. Regexes are linear, so no ReDoS |
| FM-7 | Vitest collects `e2e/smoke.spec.ts` (default include matches `*.spec.ts`) or Playwright collects `tests/` | `pnpm test` fails on `@playwright/test` imports, or E2E runs unit files | Vitest `include: tests/**/*.test.*`; Playwright `testDir: "e2e"` |
| FM-8 | `tsc --noEmit` on a clean checkout before `next build` lacks `next-env.d.ts` (gitignored, generated) | AC-13 step 2 fails on CSS-module/Next types | `typecheck` = `next typegen && tsc --noEmit`; implementer verifies on a clean clone |
| FM-9 | pnpm passes the literal `--` through to the script (U1). Affects **both** callers that use the `--` form: `pnpm test -- --coverage` (Vitest would see `--`) and `pnpm test:e2e -- --project=chromium --grep @smoke` / `-- --grep @smoke` (Playwright's CLI treats everything after `--` as positional test-file filters, so `--project=chromium`, `--grep`, `@smoke` become file patterns → "No tests found" → exit 1, AC-13 fails) | `ci / verify` fails; AC-13 fails; `deploy.yml` smoke fails | **Step 1 (always):** before the first push the implementer runs the exact AC-13 sequence locally on a clean clone, including `pnpm test -- --coverage` and `pnpm test:e2e -- --project=chromium --grep @smoke`, plus `deploy.yml`'s `pnpm test:e2e -- --grep @smoke`, and checks that ≥ 1 test ran. **Step 2 (only if a command fails because of the `--`):** the fallback stays inside the allowed files: add `scripts/strip-dashdash.mjs` (drops a leading `--` from `process.argv.slice(2)`, then `spawnSync` of the named bin from `node_modules/.bin` with `stdio: "inherit"`, exiting with its status) and point the scripts at it: `"test": "node scripts/strip-dashdash.mjs vitest run"`, `"test:e2e": "node scripts/strip-dashdash.mjs playwright test"`. Same behaviour with or without `--`, so local `pnpm test:e2e --grep @smoke` keeps working. `ci.yml`/`deploy.yml` are not edited. **Step 3:** whichever way U1 resolved (pass-through or stripped, pnpm version observed) is recorded in the learning note (outside-changes table) |
| FM-10 | jsdom's `engines` rejects the resolved Node 22.x (U2); Vitest 5 floor (≥ 22.12) | `pnpm install --frozen-lockfile` or test run fails in CI | Pin jsdom 29 or Vitest 4 as the PRD allows; check `node --version` from `.nvmrc` resolution first |
| FM-11 | `ci / size` counts every non-lockfile line on the PR against `main`. This branch **already** carries 1,332 added lines of docs alone (research 374, PRD 126, acceptance 110, this design ~300, ADRs 0001–0004 431) before a single line of code, so the limit is exceeded regardless of how small the scaffold is; pruning starter assets cannot bring the PR under 400 | `ci / size` is a required check on `main`/`develop`, so the PR cannot merge without the label | **Decision: path (a) — the PR ships under `large-pr-approved`.** The owner applies the label to this branch's PR after Gate 2 accepts the design and before the Integrate stage runs (labels do not re-trigger CI, so `ci / size` is re-run with `gh run rerun <id> --failed` after labelling). Recorded in the outside-changes table below with owner and timing. Path (b) — landing research/PRD/design/ADRs in a docs-only PR first — was rejected because the autonomous pipeline works on one branch per idea and would need orchestrator changes (`orchestrator/src/stages/integrate.ts`) that this run cannot make; it remains the right shape for future ideas once the orchestrator supports a docs PR per idea. The scaffold is still kept small (`--empty --no-tailwind --src-dir --import-alias "@/*"`, starter assets deleted, tiny CSS) so reviewers can read the code part of the diff, but that is hygiene, not what satisfies the check |
| FM-12 | SSR/hydration mismatch from locale-dependent text | Hydration warning in dev; flicker | At SSR `raw === ""`, so no number is formatted on the server; locale is pinned anyway |
| FM-13 | `--grep @smoke` shell quoting, project name mismatch, or `deploy.yml`'s project-less invocation running a project whose browser is not installed | E2E selects zero tests (AC-13 requires ≥ 1) or fails on a missing browser in production smoke | Tag `@smoke` in the test title; exactly one project, literally named `chromium`; implementer runs both exact invocations locally — `pnpm test:e2e -- --project=chromium --grep @smoke` (AC-13/`ci.yml`) and `pnpm test:e2e -- --grep @smoke` (`deploy.yml`) — and confirms the same single test runs in each; FM-9 covers the `--` pass-through case for both |
| FM-14 | Netlify adapter / `netlify.toml` requirements (U3) | Preview and production deploy jobs are already marked UNVERIFIED and disabled until `DEVOS_E2E_PREVIEW=enabled` | Out of this task's scope; owner handles at M4 (see below) |
| FM-15 | Mobile keypads for `inputmode="decimal"` have no minus key | Visitors cannot type a negative — intended, negatives are an error (ADR 0002) | Error text still explains it for desktop users |

Changes this design needs **outside** the files it may touch (the first row blocks merge, not an
AC; the rest block nothing):

| What | Where | Who / when |
|---|---|---|
| Apply the `large-pr-approved` label (FM-11: docs already 1,332 lines > 400), then re-run `ci / size` (`gh run rerun <id> --failed`) | This branch's PR on GitHub | **Owner**, after Gate 2 accepts this design and before the Integrate stage merges to `develop` |
| Record how U1 resolved (pnpm version, whether `--` was passed through, whether `scripts/strip-dashdash.mjs` was needed) | `docs/learning/YYYY-MM-DD-km-mi-converter.md` | Finish stage via `/dev:learn-note`, from the implementer's local run (FM-9 step 3) |
| Add a `scripts/` line to Layout **only if** FM-9 step 2 created `scripts/strip-dashdash.mjs` | `CLAUDE.md` | Owner, together with the placeholder replacement row below |
| Align parsing rule 2 with AC-10 (`-0` accepted as `+0`; single rule, two outcomes) | `docs/prd/km-mi-converter.md` lines 34–35 | Next editor of the spec (Finish stage or owner); `acceptance.json` unchanged |
| Fill Overview/Contracts from this doc; note the trust boundary is the browser only and `src/app/_components/` | `docs/architecture.md` | Build stage / implementer (DoD 10) |
| Document how to run, test and build (`pnpm dev`, `devos-verify`, `pnpm test:e2e -- --grep @smoke`) | `README.md` | Implementer (DoD 10) |
| `## [Unreleased]` → `### Added` entry for the converter page | `CHANGELOG.md` | Implementer (DoD 7) |
| Learning note + `INDEX.md` line (System design / Frontend & UI) | `docs/learning/` | Finish stage via `/dev:learn-note` (DoD 9) |
| Replace `<placeholders>` (product name, stack lines, host) now that the stack is chosen | `CLAUDE.md` | Owner, after Gate 2 accepts ADR 0001 |
| `netlify.toml` / preview `publish` dir for the Next adapter (U3) | repo root, `ci.yml` preview jobs | Owner at M4; not this run |
| Accepting ADRs 0001–0004 (`status: proposed` → `accepted`) | `docs/decisions/` | Gate 2 reviewer |

## Scaling path

There is no load to scale: a static page on a CDN already serves any realistic traffic. The paths
that matter are feature scaling, and the module shape keeps them small: adding units means turning
`Unit` into a wider union and `MI_IN_KM` into a factor table in `src/data/units.ts` (per the
`CLAUDE.md` "static data" rule) while `parseDistance` and `formatDistance` stay untouched; adding a
locale means passing a locale into `formatDistance` and, if comma decimals are then accepted,
replacing rule 3 with locale-aware parsing (ADR 0002 "revisit if"); adding any server-side
behaviour (sharing a conversion by URL, an API) introduces the first real boundary, at which point
Zod validation and server-side checks apply as `CLAUDE.md` already requires. Nothing in this design
has to be undone for any of those.
