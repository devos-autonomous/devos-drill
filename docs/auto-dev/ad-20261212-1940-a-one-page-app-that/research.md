# Research: one-page km ⇄ mi converter with validation and tests

Run: `ad-20261212-1940-a-one-page-app-that` · Stage: Research · Date: 2026-12-12

Repository state at research time: the repo is the Dev OS template with **no application code yet**
(no `package.json`, no `src/`). `CLAUDE.md` names the intended stack (Next.js App Router, TypeScript
strict, pnpm, Netlify/Vercel, Zod at every boundary, Vitest-style unit tests in `tests/`, Playwright in
`e2e/`), `.nvmrc` pins Node `22`, and `ci.yml` runs `pnpm install --frozen-lockfile`, `pnpm typecheck`,
`pnpm lint`, `pnpm test -- --coverage`, `pnpm build`, and (when preview is enabled) uploads `.next` and
runs `pnpm test:e2e -- --project=chromium --grep @smoke`. So this "feature" is really **bootstrapping the
app plus the converter**, and every claim below is about the tooling a first task must put in place.

Tooling note: Context7 was not reachable from this session (no MCP tools exposed) and the sandbox has no
DNS, so `WebFetch` to official docs failed. All findings come from `WebSearch` results that point at
official pages; the official URL is cited, but the page text was **not read in full**. Anything that
rests only on a search summary is marked *(summary)* and the spec should re-check it with Context7 when
available.

## Questions

1. What is the exact km ⇄ mi factor, and which direction should be computed from it (so round-trips stay
   stable and tests can assert exact values)?
2. What stack and versions should the first task bootstrap so `ci.yml` goes green as-is (Next.js 16,
   Node 22, pnpm, ESLint without `next lint`, Vitest with `--coverage`, Playwright `@smoke`)?
3. How should the numeric input be built: `<input type="number">` vs `type="text" inputmode="decimal"`,
   and how does that choice affect validation and what tests can observe?
4. What does "input validation" mean concretely: which inputs are rejected (empty, non-numeric, negative,
   NaN/Infinity, too many digits), with what messages, and where (Zod schema shared by UI and tests)?
5. How is the result formatted (rounding, significant digits, locale) so it is deterministic in tests?
6. What accessibility contract does the page need (error association, live announcement of results)?
7. How does the app deploy to Netlify given `ci.yml` uploads `.next` — server runtime or static export?

## Findings

### F1 — The international mile is exactly 1 609.344 m, so `km = mi × 1.609344` is exact
NIST SP 811 Appendix B is the authoritative table of exact conversion factors; the NIST "approximate
conversions" page points to it for exact values. The factor `1 mi = 1.609344 km` is exact because the
1959 international yard is defined as exactly 0.9144 m (1 mi = 1 760 yd). The reverse factor
`1 km = 0.621 371 192 237 334 … mi` is **not** a terminating decimal, so the implementation should hold a
single constant `KM_PER_MILE = 1.609344` and compute `miles = km / KM_PER_MILE`, never a second
rounded constant. Do not confuse with the U.S. survey mile (1 609.347 219 m), deprecated in 2023.
Source: https://www.nist.gov/pml/weights-and-measures/approximate-conversions-us-customary-measures-metric
Source: https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8 *(primary table not fetched; see Risks)*

### F2 — Next.js 16 is the current major: Turbopack default, Node ≥ 20.9, `next lint` removed
The Next.js 16 upgrade guide states Turbopack is stable and default for `next dev` and `next build`,
minimum Node.js is 20.9.0 (LTS), minimum TypeScript 5.1. The App Router ships React 19.2 features.
`next build` no longer runs the linter; linting is a separate script. `.nvmrc` = 22 satisfies this.
Source: https://nextjs.org/docs/app/guides/upgrading/version-16 *(summary)*
Source: https://nextjs.org/blog/next-16 *(summary)*

### F3 — ESLint must be configured as flat config with `eslint-config-next`; `pnpm lint` = `eslint .`
Official ESLint config page: `next lint` is removed starting Next.js 16; the `eslint` key in
`next.config` is obsolete; install with `pnpm add -D eslint eslint-config-next`; `eslint.config.mjs`
imports from `eslint/config` and uses `eslint-config-next` (supports ESLint 9 and 10). A codemod
`npx @next/codemod@canary next-lint-to-eslint-cli .` exists for migrations. For a new app there is nothing
to migrate: write the flat config directly and set `"lint": "eslint ."` so `ci.yml`'s `pnpm lint` works.
Source: https://nextjs.org/docs/app/api-reference/config/eslint *(summary)*

### F4 — `create-next-app` supports `--yes` and `--use-pnpm`; TypeScript/ESLint/App Router/src-dir are prompts
The CLI reference confirms `--use-pnpm` (also `--use-npm`) and `--yes` ("use previous preferences or
defaults for all options"). TypeScript, linter choice (ESLint or Biome), App Router and `src/` directory
appear as interactive prompts; the search did not confirm the `--typescript --eslint --app --src-dir`
flags for v16. Run `pnpm dlx create-next-app@latest --help` before scripting the bootstrap, or scaffold by
hand (a handful of files) to keep the diff small and reviewable.
Source: https://nextjs.org/docs/app/api-reference/cli/create-next-app *(summary)*
Source: https://nextjs.org/docs/app/getting-started/installation *(summary)*

### F5 — Official Vitest setup for the App Router: `vitest.config.mts` + jsdom + `@vitejs/plugin-react`
The Next.js Vitest guide installs `vitest @vitejs/plugin-react jsdom @testing-library/react
@testing-library/dom vite-tsconfig-paths` (plus `@testing-library/jest-dom` in some variants), creates
`vitest.config.mts` with `defineConfig({ plugins: [tsconfigPaths(), react()], test: { environment:
'jsdom' } })`, and adds `"test": "vitest"` (watch mode by default — CI should use `vitest run`). Async
Server Components are not supported by Vitest; test them end-to-end. The converter is a Client Component
(F8) so unit tests with Testing Library work.
Source: https://nextjs.org/docs/app/guides/testing/vitest *(summary)*

### F6 — Vitest 5 is current (Sept 2026); `--coverage` needs `@vitest/coverage-v8`; thresholds under `coverage.thresholds`
Vitest 5.0 was announced 2026-09-03 (latest found 5.0.4, 2026-10-12). It raises minimums to Node 22.12+
and Vite 6.4+ (third-party summary — verify), auto-cleans mocks, and fails un-awaited async assertions.
Coverage providers are `v8` (default; needs `@vitest/coverage-v8` installed) or `istanbul`; thresholds
live under `coverage.thresholds` (`lines`, `functions`, `branches`, `statements`); `coverage.all` and
`ignoreEmptyLines` were removed in v4. `ci.yml` passes `--coverage`, so the package must be a
devDependency or the CI step fails.
Source: https://vitest.dev/guide/coverage *(summary)*
Source: https://vitest.dev/config/coverage *(summary)*
Source: https://v5.cn.vitest.dev/blog/vitest-5 *(summary; mirror of the official blog)*

### F7 — Playwright: tag with `{ tag: '@smoke' }`, filter with `--grep @smoke`, `webServer` + `baseURL`
Playwright's `test` API accepts a details object with `tag` (each tag starts with `@`); tags can also be in
the title; `--grep` takes a regex (`--grep-invert` excludes). The webServer doc shows
`webServer: { command: 'npm run dev', url: 'http://localhost:3000', reuseExistingServer: !process.env.CI }`
and `use: { baseURL }` so tests `goto('/')`. `ci.yml` sets `BASE_URL` for the preview job, so
`playwright.config.ts` should read `process.env.BASE_URL ?? 'http://localhost:3000'` and only start a
webServer when `BASE_URL` is unset. The Next.js Playwright guide recommends running against a production
build (`next build && next start`) in CI.
Source: https://playwright.dev/docs/api/class-test
Source: https://playwright.dev/docs/test-webserver
Source: https://playwright.dev/docs/test-annotations
Source: https://nextjs.org/docs/app/guides/testing/playwright *(summary)*

### F8 — The converter is a Client Component (`'use client'` at the top of the file)
State (`useState`) and event handlers (`onChange`) require the `'use client'` directive at the top of the
module, before imports; it marks the module and everything it imports as client. Keep `app/page.tsx` a
Server Component that renders `<Converter />` from `src/components/converter.tsx` (or `src/app/_components`),
and keep the pure conversion/validation logic in `src/lib/` with no React import so it is unit-testable in
isolation.
Source: https://nextjs.org/docs/app/api-reference/directives/use-client *(summary)*

### F9 — Zod 4 is current: `z.number()` rejects NaN and ±Infinity by default; `z.coerce.number()` applies `Number()`; custom text via `{ error }`
Zod 4 changelog: infinity is no longer valid for `z.number()`; NaN fails; `z.coerce.*` input type is
`unknown`. `z.coerce.number()` runs `Number(value)` first, so `""` → `0` (would silently pass) and
`"abc"` → NaN (fails). Custom messages use `{ error: "…" }`; `message` still works but is deprecated;
`required_error`/`invalid_type_error` are gone. Consequence for the spec: **do not use `z.coerce.number()`
on the raw input string** — trim and reject empty strings explicitly, then parse with a regex or
`Number()` guarded by `Number.isFinite`, then validate the number (`.nonnegative()` etc.). `safeParse`
returns `{ success, data | error }` for UI use without exceptions.
Source: https://zod.dev/v4/changelog *(summary)*
Source: https://zod.dev/api *(summary)*
Source: https://zod.dev/error-customization *(summary)*

### F10 — `<input type="number">` hides invalid text from JS (`value === ""`, `validity.badInput === true`)
MDN/WebKit tests: when the user types something the browser cannot parse as a number, `value` is `""`
and `validity.badInput` is `true`; `valueAsNumber` is NaN. So a controlled React input of `type="number"`
cannot show the user what they typed, cannot distinguish "empty" from "garbage" without reading
`validity`, and `jsdom`/Testing Library typing of `"abc"` yields `""`. GOV.UK's design-system team moved
away from `type="number"` for exactly this reason (silently discarded input, accidental scroll/arrow
changes) to `type="text" inputmode="numeric"`; for decimals other public design systems warn that
`inputmode="decimal"` keypads on some Android devices lack the locale's decimal separator.
Source: https://developer.mozilla.org/en-US/docs/Web/API/ValidityState/badInput
Source: https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/valueAsNumber
Source: https://technology.blog.gov.uk/2020/02/24/why-the-gov-uk-design-system-team-changed-the-input-type-for-numbers/
Source: https://design-system.service.gov.uk/components/text-input/ *(summary)*

### F11 — `Intl.NumberFormat` gives deterministic rounding; `unit` style supports `kilometer` and `mile`
`style: "unit"` requires `unit` (no default); `unitDisplay` is `short` (default) | `narrow` | `long`;
`maximumFractionDigits` controls rounding and the default `roundingMode` is `halfExpand` (round half away
from zero), which is the "school" rounding users expect. `unit` style has broad modern browser support
(Chrome 77+, Firefox and Safari later). `Number.prototype.toFixed` is **not** safe for display rounding:
`(1.005).toFixed(2) === "1.00"` and `(2.55).toFixed(1) === "2.5"` because of binary representation.
Pin the locale (`'en-GB'`/`'en-US'`) in both the component and tests so the decimal separator and
grouping are stable in jsdom and in Playwright.
Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat
Source: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Number/toFixed
Source: https://tc39.es/proposal-intl-numberformat-v3/out/numberformat/proposed.html

### F12 — Accessibility contract: `aria-describedby` + `aria-invalid` for errors, `role="status"` for results
WAI Forms tutorial: tie an error message to its field with `aria-describedby`; mark the field
`aria-invalid="true"`; errors go in a `role="alert"` (≡ `aria-live="assertive"`) container that exists at
page load. WCAG 2.1 SC 4.1.3 Status Messages (AA): a changed result must be announced without taking
focus — `role="status"` / `aria-live="polite"` is the fit for the converted value. SC 3.3.1 Error
Identification (A): the error must be described in text, not colour alone. These map directly to
Testing Library queries (`getByRole('status')`, `getByRole('alert')`, `toHaveAccessibleDescription`).
Source: https://www.w3.org/WAI/tutorials/forms/notifications/
Source: https://www.w3.org/WAI/WCAG21/Understanding/status-messages
Source: https://www.w3.org/WAI/WCAG22/Understanding/error-identification
Source: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA21

### F13 — Testing Library `user-event` v14: `userEvent.setup()` before render, `user.type` / `user.clear`
v14 recommends `const user = userEvent.setup()` before `render`, then `await user.type(input, '5')` and
`await user.clear(input)`; v13 is unmaintained. Install `@testing-library/user-event` alongside
`@testing-library/dom`/`react`; add `@testing-library/jest-dom/vitest` in a setup file for matchers.
Source: https://testing-library.com/docs/user-event/setup
Source: https://testing-library.com/docs/user-event/utility

### F14 — Netlify supports Next.js 16 with zero config via the OpenNext adapter (v5); static export unverified
Netlify's docs cover Next.js ≥ 13.5 on adapter v5; the changelog (2025-10-21) says Next.js 16 deploys with
zero configuration; Next.js 16.2 introduced a stable Adapter API built with OpenNext/Netlify. The
template's `ci.yml` preview job uploads `.next` and runs `netlify deploy --dir=site` with a comment that
the JSON field is unverified — that job is off (`DEVOS_E2E_PREVIEW` unset) and is **not** this feature's
concern. Static export (`output: 'export'` → `out/`) is supported by Next.js (Cache Components and Partial
Prefetching must be disabled), but no Netlify page about the publish dir for static exports was found.
Source: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/ *(summary)*
Source: https://www.netlify.com/changelog/next-js-16-deploy-on-netlify/ *(summary)*
Source: https://nextjs.org/docs/app/guides/static-exports *(summary)*

## Options

### O1 — Input element
| Option | Pros | Cons |
|---|---|---|
| **A. `type="text" inputmode="decimal"` + own parsing (recommended)** | Full control of validation; user sees exactly what they typed; errors are testable in jsdom; GOV.UK-backed | Must write the parser (trim, optional sign, `.`/`,` handling); no native spinner |
| B. `type="number" step="any"` | Native keypad and `valueAsNumber` | Invalid text becomes `""` (F10) so "not a number" cannot be shown; scroll-wheel/arrow accidental changes; jsdom behaviour differs from browsers |
| C. `type="text"` + `pattern` attribute, native constraint validation | Zero JS for the first error | Native bubbles are not styleable or reliably announced; still need JS for the converted value |

### O2 — Where validation lives
| Option | Pros | Cons |
|---|---|---|
| **A. One Zod schema in `src/lib/convert.ts`, `safeParse` in the component (recommended)** | Matches CLAUDE.md "validate every boundary with Zod"; same schema unit-tested and used by UI; messages via `{ error }` | Must avoid `z.coerce.number()` on raw strings (F9): pre-parse string → number |
| B. Hand-rolled `parseDistance()` returning a discriminated union, no Zod | Smaller bundle | Diverges from project convention; reviewers will ask for Zod |
| C. React Hook Form + zodResolver | Scales to many fields | Over-engineering for one field; extra dependency |

### O3 — Conversion direction / UI shape
| Option | Pros | Cons |
|---|---|---|
| **A. One value field + a unit toggle (km → mi / mi → km) with a "swap" button (recommended)** | Single validated field; one result region; simplest tests | Users converting back must press swap |
| B. Two linked fields that update each other | Familiar "currency converter" feel | Two sources of truth; floating-point echo (typing in one rewrites the other, F11) needs careful rounding; more state to test |

### O4 — Result rounding
| Option | Pros | Cons |
|---|---|---|
| **A. `Intl.NumberFormat(locale, { maximumFractionDigits: 3 })` with pinned locale (recommended)** | Correct halfExpand rounding; grouping; optional `unit` style for "km"/"mi" | Locale must be pinned in tests |
| B. `toFixed(3)` | Trivial | Wrong on half cases (F11) |
| C. Return unrounded number and let the UI round | Pure function stays exact for tests | Still need A or B for display |

### O5 — Test layers
| Option | Pros | Cons |
|---|---|---|
| **A. Vitest unit tests for `src/lib/convert.ts` (exact values, edge cases) + Testing Library component tests (errors, `role=status`) + one Playwright `@smoke` e2e (recommended)** | Each AC maps to a test; `ci.yml` matches (`--coverage`, `--grep @smoke`) | Three toolchains to bootstrap in one task (size pressure, see Risks) |
| B. Unit + e2e only | Smaller setup | Accessibility/error wiring is only covered end-to-end (slow, flaky) |

### O6 — Hosting shape
| Option | Pros | Cons |
|---|---|---|
| **A. Default Next.js build (`.next`), Netlify OpenNext adapter (recommended, matches `ci.yml`)** | Zero config on Netlify; template's preview job already uploads `.next` | Node runtime for a page that needs none |
| B. `output: 'export'` → `out/` | Pure static, cheapest | Diverges from `ci.yml` artifact path; Netlify publish dir for export not confirmed (F14) |

## Risks

- **No Context7 and no direct doc fetch in this session.** Every Next.js/Zod/Vitest/Netlify claim marked
  *(summary)* was read through search snippets of the official page, not the page itself. The spec/build
  stage must confirm with Context7 (`/vercel/next.js`, `/colinhacks/zod`, `/vitest-dev/vitest`,
  `/microsoft/playwright`) before writing config, in particular: `vitest.config.mts` shape for Next 16,
  `eslint.config.mjs` export form for `eslint-config-next` on ESLint 10, and `create-next-app` flags.
- **Unverified:** NIST SP 811 B.8 table text (exactness of 1.609344 rests on the 1959 definition and
  secondary tables, not on a fetched primary row).
- **Unverified:** Vitest 5 minimum Node 22.12 / Vite 6.4 (third-party summary). `.nvmrc` = `22` resolves
  to the latest 22.x locally, but `setup-node` in CI may pick a 22.x that satisfies it anyway; pin
  `22.12` or later if Vitest 5 is chosen, or use Vitest 4.
- **Unverified:** whether `create-next-app@latest` still accepts `--typescript --eslint --app --src-dir
  --no-tailwind` non-interactively (only `--yes` and `--use-pnpm` confirmed). Scaffold by hand if not.
- **Unverified:** HTML spec behaviour of `type="number"` with locale decimal commas (not found); moot if
  O1-A is chosen, but the parser must then decide whether `"1,5"` is accepted as 1.5 or rejected.
- **Unverified:** Netlify publish directory for `output: 'export'`; the `netlify deploy --json` field used
  in `ci.yml` is already flagged UNVERIFIED there. Both are out of scope for this feature; do not touch
  `ci.yml`.
- **Diff size.** Bootstrapping Next.js + ESLint flat config + Vitest + Testing Library + Playwright plus
  the feature will exceed 400 changed lines (lockfile excluded, but configs, `app/layout.tsx`,
  `globals.css`, tests count). Plan either two tasks (001 scaffold + verify pipeline with `skip-changelog`;
  002 converter + tests) or request `large-pr-approved`.
- **`pnpm test -- --coverage` in CI requires `@vitest/coverage-v8`** matching the Vitest major; forgetting
  it fails `ci / verify`. Also set `"test": "vitest run"` (not `vitest`, which watches and never exits).
- **Floating-point round-trips.** `km → mi → km` will not reproduce the input bit-exactly for most values;
  tests must use `toBeCloseTo` or compare formatted strings, and the AC must state the displayed precision.
- **Overflow/huge inputs.** `Number("1e400")` is `Infinity` and Zod 4 rejects it (F9) — good — but the
  spec must choose an upper bound (e.g. ≤ 1e15) and a digit limit so the formatted result is readable.
- **Negative distances.** Decide in the spec whether negatives are rejected (`.nonnegative()`) or allowed;
  the AC and the Zod schema must agree.
- **Locale in tests.** jsdom/Node ICU and the Playwright Chromium locale may differ from the developer's
  machine; pin the formatter locale and set `locale` in `playwright.config.ts` `use`.
- **PII:** none involved; fixtures are numbers only.
