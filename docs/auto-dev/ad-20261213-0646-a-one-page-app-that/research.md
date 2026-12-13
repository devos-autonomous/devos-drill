# Research: one-page km ⇄ mi converter with validation and tests

Run: `ad-20261213-0646-a-one-page-app-that` · Stage: Research · Date: 2026-12-13

Context observed in the repo (not from the idea): the checkout is a bare Dev OS template. There is **no
`package.json`, lockfile, `src/`, `tests/` or `e2e/` yet**; only `CLAUDE.md`, `.nvmrc` (`22`),
`lefthook.yml`, the Dev OS workflows (`ci.yml`, `deploy.yml`, …) and doc templates. `CLAUDE.md` names
the intended stack as Next.js 16 (App Router), TypeScript strict, Zod at every boundary, pnpm only,
Netlify host. `ci.yml` runs `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test
-- --coverage && pnpm build`, and `deploy.yml` / the preview jobs run `pnpm test:e2e -- --grep @smoke`
with Playwright chromium. So "a one-page app" here means **bootstrapping the application skeleton plus
the converter**, and every script name CI calls must exist.

Tooling note for this stage: the Context7 MCP tools were not registered in this session and
`WebFetch` had no DNS (`ENOTFOUND` for nextjs.org, zod.dev, playwright.dev, developer.mozilla.org,
docs.netlify.com, nist.gov). All findings below come from hosted `WebSearch` results that surfaced
the official pages; the URLs cited are those official pages. Nothing was read from a non-official
source for an API claim. Where a search result was a paraphrase rather than a quote, the finding says
so and the item is also listed under Risks.

## Questions

1. What is the exact conversion factor, and which direction is "exact"? (Rounding and round-trip
   behaviour follow from this.)
2. What is "input validation" for a number field in a browser: which inputs must be rejected
   (empty, text, `NaN`, `Infinity`, negative, scientific notation `1e3`, locale commas `1,5`,
   absurdly large values), and where is the rule enforced (UI, shared schema, both)?
3. How should results be rounded and displayed so tests are deterministic and the UI is readable
   (fixed decimals vs significant digits; `Intl.NumberFormat` with units vs manual string)?
4. Which `<input>` type gives the best accessibility and mobile keyboard: `type="number"` or
   `type="text" inputmode="decimal"`?
5. What must the project skeleton contain so `ci.yml` is green on the first PR: `typecheck`, `lint`,
   `test` (with `--coverage` working), `build`, `test:e2e` scripts; ESLint flat config; Vitest + RTL;
   Playwright with a `@smoke` test; `packageManager` field for `pnpm/action-setup`?
6. Which Node version does the toolchain need, given `.nvmrc` = 22 and the newest Vitest/jsdom
   require newer Node than Next.js's own minimum?
7. How is the acceptance split: pure conversion logic (unit tests), form behaviour (RTL tests),
   and the page in a real browser (Playwright `@smoke`)?
8. Can the diff stay ≤ 400 changed lines (excluding lockfile) when it also bootstraps the app, or
   must it be split into two tasks (skeleton, then converter)?

## Findings

### Conversion constant: 1 international mile = 1 609.344 m exactly (1959 agreement)

The statute/international mile was fixed by the 1959 international yard-and-pound agreement as
exactly 1 609.344 metres (international yard = 0.9144 m exactly, foot = 0.3048 m exactly;
1 mile = 1 760 yd = 5 280 ft). NIST's survey-foot page confirms the 1959 refinement
"1 foot = 0.3048 meter exactly" and marks the old U.S. survey foot obsolete (Federal Register notice
2019-22414). Consequences for the design:

- `KM_PER_MILE = 1.609344` is the single source of truth; `miles = km / 1.609344` and
  `km = miles * 1.609344`. Do not hard-code a second rounded constant such as `0.621371`
  (CLAUDE.md "never duplicate" rule applies to constants too).
- km → mi is a division by a non-dyadic rational, so it is never exact in binary floating point;
  mi → km is a multiplication by the same constant. Round-trip `toMiles(toKm(x))` differs from `x`
  by ulps; tests must compare with a tolerance (`toBeCloseTo`) rather than equality.
- Reference pairs for tests: 1 km = 0.621 371 192 237 334 mi; 1 mi = 1.609 344 km;
  5 km ≈ 3.106 856 mi; 26.2 mi = 42.163 8128 km (exact: 26.2 × 1.609344).

Source: https://www.nist.gov/pml/us-surveyfoot (1 ft = 0.3048 m exactly, 1959)
Source: https://www.federalregister.gov/documents/2019/10/17/2019-22414/deprecation-of-the-united-states-us-survey-foot
Source: https://en.wikipedia.org/wiki/Mile (1 609.344 m exactly; corroborating, not authoritative)

### Zod 4 `z.number()` rejects `NaN` and `±Infinity`; `safeParse` is a discriminated union

Zod 4 changed `z.number()` to accept only finite numbers: `schema.parse(NaN)` and
`schema.parse(Infinity)` both fail (`POSITIVE_INFINITY`/`NEGATIVE_INFINITY` listed as no longer
valid in the v4 changelog; `ZodNotFiniteIssue` merged into `invalid_type`). `z.coerce.number()`
applies `Number(value)`, so `"abc"` becomes `NaN` and is then rejected, and `""` becomes `0` and
is **accepted** — so an empty string must be rejected before coercion (e.g. `z.string().trim().min(1)`
then transform/pipe) or the UI must treat empty as "no input" rather than "0". `.safeParse()` returns
`{ success: true, data }` or `{ success: false, error }` as a discriminated union; `z.prettifyError()`
and `z.treeifyError()` are the Zod-4 formatters (`.format()`/`.flatten()` deprecated). `.int()` now
means safe integers; `z.int()` exists. Implication: one shared schema in `src/lib/` (e.g.
`convertInputSchema = z.object({ value: z.number().nonnegative().max(MAX), unit: z.enum(['km','mi']) })`)
can be used by the form and by tests; the finite check comes for free.

Source: https://zod.dev/api (z.number "allows any finite number"; NaN/Infinity ❌; z.coerce uses `Number(value)`)
Source: https://zod.dev/v4/changelog (Infinity no longer valid; `.int()` safe integers; format/flatten deprecated)
Source: https://zod.dev/basics (`.safeParse()` result is a discriminated union on `success`)
Source: https://zod.dev/error-formatting (`z.prettifyError`, `z.treeifyError`)

### `<input type="number">` is locale-sensitive and has an a11y cost; `inputmode="decimal"` is the hint, not the validator

MDN: the implicit role of `type="number"` is `spinbutton`; "if spinbutton is not an important
feature for your form control, consider not using `type="number"`" because users can accidentally
increment the value; allowed input depends on locale (`1,000.00` vs `1.000,00`), and Firefox uses
heuristics to pick the validation locale. `badInput` is a `ValidityState` member (the snippet did not
define when it is set — see Risks). `inputmode="decimal"` shows "the digits and decimal separator
for the user's locale (typically . or ,)" and "doesn't cause any validity requirements to be
enforced". Implication: a `type="text" inputmode="decimal"` field whose string is validated by the
app (accept `.` and optionally `,` as decimal separator, reject everything else) gives deterministic
behaviour across browsers and lets tests assert the exact error text; `type="number"` would make
"what the user typed" invisible to the app on bad input (the value reads as `""`).

Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number
Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input (locale example, `badInput` in ValidityState)
Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode

### Error identification: `aria-invalid` + `aria-describedby` + a live region (WCAG 3.3.1 / ARIA21)

W3C technique ARIA21 (sufficient for SC 3.3.1): set `aria-invalid="true"` on the failed field and
associate the visible error text with `aria-describedby`; do not set `aria-invalid="true"` before
validation has run. ARIA 1.2 says a live region (`role="alert"` or `aria-live`) is appropriate when
an error message is displayed after invalid input. MDN additionally documents `aria-errormessage`.
Implication for tests: RTL can assert `getByRole('textbox', { name: /kilometres/i })` has
`aria-invalid="true"` and that `getByRole('alert')` contains the message; Playwright can assert the
same by role.

Source: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA21.html
Source: https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html
Source: https://www.w3.org/TR/wai-aria-1.2/ (live region for error messages)
Source: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-errormessage

### Display rounding: `toFixed` rounds the stored binary value; `Intl.NumberFormat` supports `unit: "kilometer" | "mile"`

MDN: `toFixed` can "return unexpected results" because decimal fractions are not exactly
representable ((2.35).toFixed(1) → "2.4" but (2.55).toFixed(1) → "2.5"); `Number.EPSILON` = 2⁻⁵².
`Intl.NumberFormat` options: `style: "unit"` requires `unit`; `unitDisplay` is `"short" | "narrow" |
"long"` (default `"short"`); `maximumFractionDigits` 0–100; default rounding mode `halfExpand`;
`Intl.supportedValuesOf("unit")` lists `"kilometer"` and `"mile"` among the canonical identifiers.
Implication: keep the **numeric** result unrounded in `src/lib/` (tests use `toBeCloseTo`), and
round only for display with a fixed, documented rule (e.g. `maximumFractionDigits: 3`). Prefer
`Intl.NumberFormat(locale, { style: "unit", unit: "mile", maximumFractionDigits: 3 })` over string
concatenation — but pin the locale (`"en-GB"`/`"en"`) in the component or tests will vary by runner
locale, and jsdom/Node ICU output must be checked for the narrow/short unit label (see Risks).

Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/toFixed
Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat
Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf

### Next.js 16: Turbopack default, `next lint` removed, ESLint flat config, Node ≥ 20.9

Next.js 16 (current stable line 16.x; 16.4 released 2026-10-06, 16.4.5 is the November security
patch, 16.5.1 referenced as current in the newest blog post): Turbopack is the default bundler for
`next dev` and `next build` (`--webpack` to opt out); `next lint` is **removed** and `next build`
no longer lints, so `pnpm lint` must be `eslint .`; the docs' flat config is `eslint.config.mjs`
importing `eslint-config-next` (core-web-vitals) and `eslint-config-next/typescript`;
`eslint-config-next@16` needs ESLint ≥ 9 (ESLint 10 from 16.4.0, which needs Node ^20.19 / ^22.13 /
≥24). Minimum Node 20.9.0, TypeScript ≥ 5.1. `create-next-app` documents `--ts --app --src-dir
--use-pnpm --eslint --tailwind --yes` (and `--no-<flag>` negations); `--turbopack` is no longer listed
in the latest App Router reference because it is the default. Non-interactive scaffold:
`pnpm create next-app@latest . --yes` (defaults: TS, Tailwind, ESLint, App Router, Turbopack).

Source: https://nextjs.org/blog/next-16 (Turbopack default; `next lint` removed; Node 20.9 / TS 5.1)
Source: https://nextjs.org/docs/app/guides/upgrading/version-16 (`next build` no longer lints; codemod `next-lint-to-eslint-cli`)
Source: https://nextjs.org/docs/app/api-reference/config/eslint (eslint.config.mjs; ESLint 9/10 support matrix)
Source: https://nextjs.org/docs/app/api-reference/cli/create-next-app (flag list)
Source: https://nextjs.org/docs/app/getting-started/installation (`pnpm create next-app@latest my-app --yes`)
Source: https://nextjs.org/blog/next-16-4 (16.4, 2026-10-06)

### `"use client"` is required for the converter component (state + onChange)

A component that uses `useState` or `onChange` must be in a module that starts with `'use client'`
before any imports; the directive marks the boundary for the whole module and only entry files
rendered by Server Components need it. `src/app/page.tsx` can stay a Server Component that renders a
`<Converter />` client component, which keeps the page metadata/server rendering and makes the
converter unit-testable with RTL (Vitest cannot test **async** Server Components, but sync server
and client components are fine).

Source: https://nextjs.org/docs/app/api-reference/directives/use-client
Source: https://nextjs.org/docs/app/guides/server-and-client-boundary

### Vitest with Next.js: RTL + jsdom + `vite-tsconfig-paths`; `--coverage` needs `@vitest/coverage-v8`

The official guide installs `vitest @vitejs/plugin-react jsdom @testing-library/react
@testing-library/dom vite-tsconfig-paths` (plus `@types/node@24` for TS) and a `vitest.config.mts`
with `plugins: [react()]` and `test: { environment: 'jsdom' }` (older guide versions show
`defineConfig` from `vitest/config` with exactly that shape; the current snippet was truncated in the
search result — Risks). The guide warns: "Vitest 5 and jsdom 31 require a newer Node.js version than
the Next.js minimum. Use Node.js 24.15 or later". Vitest 5.0 itself requires Node ≥ 22.12.0 and Vite
≥ 6.4.0. `ci.yml` runs `pnpm test -- --coverage`: the v8 provider is the default, `--coverage` is the
flag, and `@vitest/coverage-v8` must be a devDependency (otherwise Vitest prompts to install it, which
fails in CI). Testing Library: `getByRole('spinbutton')` only applies to `type="number"`; for a text
input use `getByRole('textbox', { name })`; user-event v14 is `const user = userEvent.setup(); await
user.clear(el); await user.type(el, '42')`.

Source: https://nextjs.org/docs/app/guides/testing/vitest
Source: https://vitest.dev/blog/vitest-5.html (Node ≥ 22.12.0, Vite ≥ 6.4.0)
Source: https://vitest.dev/guide/coverage (v8 default; `--coverage`; `npm i -D @vitest/coverage-v8`)
Source: https://testing-library.com/docs/queries/byrole/
Source: https://testing-library.com/docs/user-event/utility/ (`clear`, `type`)

### Playwright: `webServer` + explicit `baseURL`; tags filtered with `--grep @smoke`

`playwright.config.ts`: `use.baseURL` must be set explicitly (the docs now say only `port`, not
`url`, is propagated to `baseURL`); `webServer: { command, url, reuseExistingServer: !process.env.CI }`
starts the app and polls `url` until it returns 2xx/3xx/400–403. `--grep @smoke` matches tags in test
titles/tags across project, file, describe and test name. `deploy.yml` and the preview job set
`BASE_URL` in the environment, so the config should be `baseURL: process.env.BASE_URL ??
'http://localhost:3000'` and only start `webServer` when `BASE_URL` is unset (otherwise the smoke run
against production would try to boot a local server). The Next.js guide bootstraps with
`pnpm create playwright`, but that is interactive; writing the config by hand is smaller.

Source: https://playwright.dev/docs/test-webserver
Source: https://playwright.dev/docs/test-configuration (baseURL recommendation; `grep`)
Source: https://playwright.dev/docs/test-annotations (tags, `--grep @fast` example)
Source: https://nextjs.org/docs/pages/guides/testing/playwright

### `pnpm/action-setup` reads `packageManager`; passing both is an error

`ci.yml` uses `pnpm/action-setup` **without** `version:`. The README says `version` is optional
only when `package.json` has `"packageManager": "pnpm@x.y.z"` (or `devEngines.packageManager`), and
that setting both causes "Multiple versions of pnpm specified". `auto-dev.yml` does pass
`version: 10`. Implication: `package.json` must carry `"packageManager": "pnpm@<exact>"`, or
`ci / verify` fails before install; the newest README note that omission is allowed "only when
packageManager declares pnpm v11 or newer" is a paraphrase — Risks.

Source: https://github.com/pnpm/action-setup (README, `version` input)

### Netlify + Next.js: adapter auto-installed, `next build` / publish `.next`; CLI `deploy` flags

Netlify maintains the OpenNext-based Next.js adapter for Next.js ≥ 13.5; it is installed
automatically when Netlify builds the site ("Build command `next build`, publish `.next`"); no
`netlify.toml` is required for a standard setup; pinning `@netlify/plugin-nextjs` is possible but
then the project owns upgrades (November 2026 advisory: ≥ 5.16.6). The CLI reference documents
`deploy --prod`, `--dir`, `--alias` (draft URLs only), `--json`, `--no-build`, `--remote`; a `--build`
flag was **not** found in the reference page (Risks). This feature does not change the deploy
workflow, but it determines that the app must `next build` cleanly and should not add a
`netlify.toml` unless the adapter is pinned.

Source: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/
Source: https://www.netlify.com/knowledge-base/how-to-deploy-nextjs-astro-nuxt-or-sveltekit-to-netlify/
Source: https://cli.netlify.com/commands/deploy/

### Node 22 is in Maintenance LTS until 2027-04-30

`.nvmrc` is `22`. Node 22 entered Maintenance LTS on 2025-10-21 (EOL 2027-04-30); Node 24 is the
Active LTS. Vitest 5 needs ≥ 22.12.0, which `.nvmrc`'s major-only `22` resolves to (setup-node picks
the latest 22.x). The Next.js Vitest guide nevertheless recommends Node 24.15+ for Vitest 5 + jsdom
31. Either keep Node 22 and pin Vitest 4 / jsdom 30, or bump `.nvmrc` to `24` — a one-line change,
but it is shared infrastructure, so it belongs in the spec as an explicit decision (Options).

Source: https://nodejs.org/en/about/previous-releases
Source: https://github.com/nodejs/Release (schedule: 22 Maintenance start 2025-10-21, EOL 2027-04-30)

## Options

### A. Validation and input element

1. **`type="text" inputmode="decimal"` + shared Zod schema (recommended).** Parse the string in
   `src/lib/convert.ts` (trim; accept `^[+-]?(\d+([.,]\d*)?|[.,]\d+)$`, normalise `,` → `.`; then
   `z.number().nonnegative().max(1e12)` via `z.coerce`/`pipe`). Deterministic across browsers and
   locales; error text is fully under test; a11y per ARIA21. Trade-off: no native spinner, must
   write the regex and the error copy yourself; scientific notation (`1e3`) is rejected by design.
2. **`type="number" step="any"`.** Native keyboard, native `badInput`. Trade-off: the typed text is
   invisible on bad input (value is `""`), locale decimal rules differ per browser (MDN), spinbutton
   a11y warning, and `-`/`e` handling differs across engines, so tests become browser-specific.
3. **Native constraint validation only (`required`, `min`, `pattern`).** Smallest code. Trade-off:
   messages are browser-generated (untestable text, not localised by us) and CLAUDE.md requires Zod
   at boundaries anyway.

### B. Where the conversion logic lives

1. **Pure functions in `src/lib/convert.ts` (`kmToMiles`, `milesToKm`, `parseDistance`,
   `formatDistance`) + a `'use client'` `Converter` component (recommended).** Unit tests hit the
   functions (fast, exact AC mapping), RTL tests hit the component, one Playwright `@smoke` test
   hits `/`. No server action/API route: the conversion needs no server and no authorization (there
   is no user data), so "authorization server-side on every route" is satisfied vacuously — say so in
   the PRD's AC-2 slot rather than inventing an auth check.
2. **Server Action does the conversion.** Exercises the Zod-at-boundary rule on a real boundary.
   Trade-off: network round-trip for arithmetic, a loading state, harder RTL tests, and nothing gained.

### C. Direction handling (UI)

1. **Two linked fields (km and mi), typing in either updates the other** — the classic converter;
   needs a "which field is the source" state so the other is derived and rounding never feeds back.
2. **One value field + a unit toggle/`<select>` + a "swap" button** — simpler state, one error
   region; slightly more clicks. Either satisfies "converts kilometres to miles and back"; pick in
   the spec and write the AC to the chosen one.

### D. Rounding/display

1. `Intl.NumberFormat('en', { style: 'unit', unit, maximumFractionDigits: 3 })` — localised unit
   labels, halfExpand rounding, but output must be checked under Node's ICU (`"3.107 mi"` short form).
2. `Number(value.toFixed(3))` / manual string — simplest and fully predictable, loses unit
   formatting; known binary-rounding edge cases (document them in tests with `toBeCloseTo`).

### E. Task split vs. 400-line limit

1. **Two tasks: 001 bootstrap skeleton (create-next-app output trimmed, scripts, ESLint flat config,
   Vitest, Playwright config, CHANGELOG entry), 002 converter + tests (recommended).** The scaffold
   alone (`layout.tsx`, `page.tsx`, `globals.css`, configs, `.gitignore`, README) is likely to be
   150–300 lines excluding the lockfile, so one combined PR risks the `ci / size` gate.
2. One task labelled `large-pr-approved`. Fewer PRs, but needs a human label and reviews a bigger diff.

### F. Node version

1. Keep `.nvmrc` = `22`, pin `vitest@4` + `jsdom@30` (or `happy-dom`) — no infra change.
2. Bump `.nvmrc` to `24` and use Vitest 5 / jsdom 31 per the Next.js guide — needs a sentence in the
   runbook/README (DoD item 10) and is the Active LTS.

## Risks

- **No Context7 / no WebFetch in this stage.** Every finding comes from search-engine summaries of
  the official pages; exact config file contents (e.g. the current `vitest.config.mts` body in the
  Next.js guide, the exact `eslint.config.mjs` export shape with `defineConfig`) were paraphrased or
  truncated. The implementer must open the cited pages (or Context7) before writing those files.
- **Unverified: `netlify deploy --build`.** `deploy.yml` uses `--build`, but the CLI reference search
  only surfaced `--no-build` and `--remote`. Out of scope for this feature, but the production smoke
  path has not been proven for a Next.js site; the preview job also deploys `--dir=site` from an
  uploaded `.next`, which does not match "Netlify runs `next build` with the adapter". Flag in the
  spec as a known pipeline gap (its comments already say "M4 adapts").
- **Unverified: `pnpm/action-setup` "pnpm v11 or newer" condition** for omitting `version`. If true,
  `packageManager` must be `pnpm@11.x`; otherwise `ci.yml` needs `version:`. Check the README at the
  pinned action SHA (`73e46992…`, tagged v6.1.1) before choosing the pnpm version.
- **Unverified: when `validity.badInput` is set** for `type="number"` (only relevant if Option A.2).
- **Unverified: exact jsdom 31 Node requirement** (the Next.js guide says "Node 24.15+" for Vitest 5
  + jsdom 31; Vitest's own floor is 22.12.0). Decide Option F before installing.
- **Unverified: Node ICU output of `Intl.NumberFormat` unit style** (`"3.107 mi"` vs `"3.107 mi."`
  vs `"3.107 miles"` depends on `unitDisplay` and ICU data in jsdom/Node vs Chromium). If Option D.1
  is chosen, assert on the number and the accessible label separately, not on one concatenated string.
- **Unverified: Zod 4 `z.coerce.number()` on `""`** — `Number("")` is `0` by JavaScript semantics
  (inference, not a Zod doc statement); the spec must still require "empty input shows no result and
  no error until the user types" and a test for it.
- **Floating-point round-trip.** `milesToKm(kmToMiles(x))` is not bit-identical to `x`; tests need
  `toBeCloseTo(x, 9)` or similar, and the UI must derive the "other" field from the source field
  only, never re-parse its own rounded output (Option C.1 feedback loop).
- **Upper bound and precision.** Values ≥ 2⁵³ lose integer precision; very large inputs render in
  exponent form. The schema needs an explicit `max` (e.g. 1e12 km, far beyond any terrestrial
  distance) with a tested error message.
- **Locale decimal comma.** Accepting `,` as a decimal separator (Option A.1) conflicts with
  thousands-grouping (`1,000`). Pick one rule in the spec (recommended: accept `,` only as a decimal
  separator when there is exactly one and no `.`; reject grouping) and test it.
- **Release line drift.** Next.js 16.x minors ship monthly with security patches (16.4.5 in Nov 2026;
  16.5.1 referenced as current). Pin `next` to the newest stable at implementation time, not to a
  version read here.
- **Scope creep.** The idea says one page, validation and tests. Tailwind, a design brief
  (`docs/design/`), Sentry/PostHog from `CLAUDE.md`'s template stack, and unit history/persistence are
  not asked for; the spec should list them as non-goals.
- **Sensitive data.** None: the app stores nothing and takes a single number. State this in the PRD
  so the security review can mark PII as not applicable.
