# Research: one-page km ⇄ mi converter with input validation and tests

Run: `ad-20261213-0311-a-one-page-app-that` · Class: feature · Date: 2026-12-13

Repository state at research time: **no application code exists yet** (no `package.json`, no `src/`,
no lockfile). The checkout holds only the Dev OS scaffolding: `CLAUDE.md` (template, names
Next.js 16 App Router, TypeScript strict, pnpm, Netlify), `.nvmrc` = `22`, `ci.yml` (runs
`pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build`; preview job uploads `.next`
and runs `pnpm test:e2e -- --project=chromium --grep @smoke` with `BASE_URL`), `lefthook.yml`,
doc templates. This feature therefore also has to **bootstrap the app** so that the four CI
commands exist and pass.

Tooling note: the Context7 MCP tools were not available in this session (ToolSearch found no
`context7` tool) and `WebFetch` had no DNS. Every finding below is sourced from an official doc
page reached through domain-restricted web search; nothing is quoted from third-party sites.

## Questions

1. What is the exact conversion factor, and which "mile" is meant (international vs US survey)?
2. How should the page be built in the repo's declared stack (Next.js 16 App Router, TS strict,
   pnpm) so that `typecheck`, `lint`, `test --coverage`, `build` and `test:e2e --grep @smoke` all exist?
3. Which input element and attributes give the best mobile keyboard, accessibility and validation
   story (`type="number"` vs `type="text" inputmode="decimal"`)?
4. What does "input validation" mean concretely: empty, non-numeric, negative, `Infinity`/`NaN`,
   overflow, locale decimal separators? Where is the boundary and how is Zod used for it?
5. How should results be rounded/formatted so they are stable, testable and locale-aware?
6. What test layers are needed (pure conversion unit tests, component tests, Playwright smoke) and
   how do they wire into the CI commands already in `ci.yml`?
7. Does the `.nvmrc` = 22 Node version satisfy Next.js 16 and the test tooling?
8. How does the app deploy to Netlify (ci.yml's preview job assumes `.next` + `netlify deploy --dir`)?
9. Does the authorization acceptance item in the PRD template apply (there is no backend/user data)?

## Findings

### Conversion factor: 1 international mile = 1 609.344 m exactly
NIST SP 811 Appendix B.8 lists "mile (mi) → meter (m): multiply by 1.609 344 E+03". NIST's unit
conversion pages state "1 mile (mi) = 5280 feet (exactly) = 1.609 344 kilometers (exactly)", derived
from 1 ft = 0.3048 m exactly (1959 international yard/foot agreement). The **US survey mile** is a
different value (≈ 1 609.347 219 m) and must not be used. Implication: define a single constant
`KM_PER_MILE = 1.609344` and compute `miles = km / KM_PER_MILE`; do not multiply by a rounded
reciprocal such as 0.621371 (that introduces error on the 7th significant digit and breaks
round-trip tests).
Source: https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8
Source: https://www.nist.gov/pml/owm/metric-si/unit-conversion/approximate-conversions-us-customary-measures-metric
Source: https://www.nist.gov/pml/us-surveyfoot/revised-unit-conversion-factors

### Next.js 16 baseline: Node ≥ 20.9, TS ≥ 5.1, Turbopack default, `next lint` removed
The v16 upgrade guide sets Node.js minimum 20.9.0 (Node 18 dropped) and TypeScript minimum 5.1.
Turbopack is the default for `next dev` and `next build` (no `--turbopack` flag needed; opt out with
`next build --webpack`). React 18.2+ is still supported but deprecated; React 19 is recommended and
will be required in Next.js 17. `middleware.ts` is renamed `proxy.ts` (irrelevant here: no proxy).
Implication: `.nvmrc` 22 satisfies Next.js; React 19 should be used.
Source: https://nextjs.org/docs/app/guides/upgrading/version-16
Source: https://nextjs.org/docs/messages/react-version
Source: https://nextjs.org/blog/next-16

### ESLint in Next.js 16: `eslint .` with `eslint-config-next` flat config
`next lint` is removed in Next.js 16; the `lint` script must call the ESLint CLI directly
(`eslint .`). Install `eslint` + `eslint-config-next` (`eslint-config-next@16` needs ESLint ≥ 9;
≥ 16.4.0 supports ESLint 10). The documented `eslint.config.mjs` imports `defineConfig`,
`globalIgnores` from `eslint/config`, `nextVitals` from `eslint-config-next/core-web-vitals`,
`nextTs` from `eslint-config-next/typescript`, spreads both, and ignores `.next/**`, `out/**`,
`build/**`, `next-env.d.ts`. Caveat from the docs: installing TypeScript 7 as `typescript` breaks
ESLint config loading (typescript-eslint needs the TS 6 compiler API) — stay on TypeScript 5.x/6.x.
Source: https://nextjs.org/docs/app/api-reference/config/eslint

### Scaffolding: `create-next-app` non-interactive flags
`pnpm create next-app@latest <dir> --yes` skips prompts; flags `--ts`, `--app`, `--src-dir`,
`--use-pnpm`, `--tailwind`/`--no-tailwind`, `--eslint`/`--no-eslint` exist (defaults can be negated
with `--no-`). Current defaults: TypeScript, Tailwind, ESLint, App Router, Turbopack, plus an
`AGENTS.md`. The repo convention is `src/app/` (CLAUDE.md), so `--src-dir --app` match it. The
generated `AGENTS.md`, `README.md` and default page/assets would need pruning to stay under the
400-line PR cap. A `--biome` flag was *not* confirmed by the docs reached.
Source: https://nextjs.org/docs/app/api-reference/cli/create-next-app
Source: https://nextjs.org/docs/app/getting-started/installation

### Interactive converter must be a Client Component (`'use client'`)
Hooks like `useState` fail in a server component; `'use client'` at the top of the file marks the
entry point of the client subtree. Client components are still pre-rendered to HTML on the server,
so the page remains static-renderable; only state/event handlers activate in the browser. Props
crossing the boundary must be serializable. Implication: `src/app/page.tsx` (server) renders a
`<Converter />` client component from `src/app/` or `src/lib/`-adjacent UI folder; pure conversion
and validation logic lives in `src/lib/` and is framework-free (easy unit tests).
Source: https://nextjs.org/docs/app/guides/server-and-client-boundary
Source: https://nextjs.org/docs/app/building-your-application/rendering/client-components

### Unit/component tests: Vitest + React Testing Library per the official Next.js guide
The current guide installs `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`,
`@testing-library/dom`, and (TS) `vite-tsconfig-paths`; config file `vitest.config.mts` with the
React plugin, `tsconfigPaths()`, `test.environment: 'jsdom'`; package script `"test": "vitest"`.
Caveats: Vitest's jsdom setup does not run App Router navigation; `vitest` alone runs in watch
mode (CI needs `vitest run`). The guide's summary mentions Vitest 5 + jsdom 31 with a Node
24.15 note — see Risks; Vitest's own docs say Vitest 5 needs Node ≥ 22.12.0 and Vite ≥ 6.4.0.
Source: https://nextjs.org/docs/app/guides/testing/vitest
Source: https://vitest.dev/guide/migration/
Source: https://vitest.dev/blog/vitest-5.html

### jest-dom matchers with Vitest use the `/vitest` entry in `setupFiles`
`@testing-library/jest-dom` must be imported as `@testing-library/jest-dom/vitest` from a setup
file listed in Vitest `setupFiles`; the plain entry no longer registers Vitest matchers/types in
recent versions. Install it as a direct devDependency (transitive-only installs fail to resolve
the `/vitest` subpath). `user-event` v14: call `userEvent.setup()` before `render`, then
`await user.type(input, '10')` / `await user.clear(input)`.
Source: https://github.com/testing-library/jest-dom
Source: https://testing-library.com/docs/user-event/utility/
Source: https://testing-library.com/docs/user-event/intro/

### Coverage: `pnpm test -- --coverage` works with `vitest run` + `@vitest/coverage-v8`
`ci.yml` runs `pnpm test -- --coverage`. Vitest's `--coverage` CLI flag enables coverage
(`coverage.enabled` default false, "can be overridden using --coverage CLI option"); provider
defaults to `v8` and requires `@vitest/coverage-v8` installed (`npm i -D @vitest/coverage-v8`;
otherwise Vitest prompts, which hangs CI). Default reporters `['text','html','clover','json']`
write to `coverage/` — add it to `.gitignore`. Thresholds are optional (`coverage.thresholds`).
Implication: `"test": "vitest run"` so the CI invocation becomes `vitest run --coverage`.
Source: https://vitest.dev/guide/coverage
Source: https://vitest.dev/config/coverage

### E2E: Playwright with `webServer`, `baseURL` from `BASE_URL`, `@smoke` tag
Next.js recommends running Playwright against a production build (`next build && next start`);
`webServer` can start it. Playwright `webServer` fields: `command`, `url` (ready on 2xx/3xx/
400-403), `reuseExistingServer: !process.env.CI` recommended; `port` is deprecated in favour of
`url`; `use.baseURL` should equal `webServer.url` so tests call `page.goto('/')`. Tags: put
`@smoke` in the title or `{ tag: '@smoke' }` in details; run with `--grep @smoke`. `ci.yml`
passes `BASE_URL` for the preview job, so the config must read `process.env.BASE_URL` and skip the
`webServer` when it is set, and `--project=chromium` requires a project named `chromium`.
Source: https://nextjs.org/docs/pages/guides/testing/playwright
Source: https://playwright.dev/docs/test-webserver
Source: https://playwright.dev/docs/test-annotations
Source: https://playwright.dev/docs/test-use-options

### Input element: prefer `type="text"` + `inputmode="decimal"` over `type="number"`
MDN's accessibility section on `type="number"`: implicit role is `spinbutton`; "if spinbutton is
not an important feature for your form control, consider not using type="number""; users can
accidentally increment the value with the wheel/arrow keys, and non-numeric keystrokes are
silently dropped with "no explicit feedback about what they're doing wrong". MDN's suggested
alternative is `inputmode="numeric"` plus a `pattern`. For decimals, `inputmode="decimal"`
shows a keypad with digits and the locale's decimal separator; devices "may or may not show a
minus key". `inputmode` is only a keyboard hint — it enforces nothing, so validation stays in code.
A `type="number"` field also reports `""` for unparsable input and needs `step="any"` to accept
decimals (default step is 1 → `stepMismatch`). Implication: controlled `type="text"
inputmode="decimal"` field, validate the raw string ourselves, which also makes "invalid input"
testable (we actually receive the bad string).
Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number
Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode

### Error reporting: `aria-invalid` + `aria-describedby`, live region for results
WCAG technique ARIA21: set `aria-invalid="true"` only after validation fails (never
pre-emptively on empty fields); tie the message to the field with `aria-describedby`. ARIA19:
inject messages into a container that already has `role="alert"`/live region so screen readers
announce them. Both are sufficient techniques for SC 3.3.1 Error Identification; ARIA19 also
for 4.1.3 Status Messages. Implication: the result output should be a polite live region
(`aria-live="polite"`/`role="status"`) and the error an `aria-describedby` target; Testing
Library queries (`getByRole('status')`, `toHaveAccessibleDescription`) make these assertable.
Source: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA21
Source: https://www.w3.org/WAI/WCAG21/Understanding/error-identification
Source: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Attributes/aria-invalid

### Parsing the string: `Number()` vs `parseFloat()` pitfalls
`Number("")` and `Number("   ")` → `0`; `Number("0x11")` → `17`; `Number("123e-1")` → `12.3`;
`Number()` returns `NaN` on trailing garbage, whereas `parseFloat("12abc")` → `12` (lenient) and
`parseFloat("")` → `NaN`. Implication: validate the *trimmed string* with an explicit decimal
regex (digits, optional single `.`, optional leading `-`) before converting, so `""`, `"0x10"`,
`"1e3"`, `"12abc"` are rejected deterministically rather than depending on coercion quirks; then
convert with `Number()` and check `Number.isFinite`.
Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number
Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/parseFloat

### Zod 4 number semantics and error customization
`z.number()` accepts only finite numbers: `NaN` and `±Infinity` fail (Zod 4 change — in Zod 3,
`.finite()` was required). Refinements: `.gt/.gte/.lt/.lte/.positive()` (= `.gt(0)`),
`.nonnegative()`, `.int()`, `.multipleOf()`. `z.coerce.number()` applies `Number(input)` first,
so `""` coerces to `0` and passes — **do not** use `z.coerce.number()` on the raw field value.
Custom messages use `{ error: "..." }` (the `message` param is deprecated; `invalid_type_error`/
`required_error` are removed). Implication: a Zod schema on the string input, e.g.
`z.string().trim().regex(DECIMAL_RE, { error: ... }).transform(Number).pipe(z.number().nonnegative().max(MAX))`,
and `safeParse` to get a discriminated `{ success, data | error }`.
Source: https://zod.dev/api
Source: https://zod.dev/v4/changelog
Source: https://zod.dev/error-customization

### Output formatting with `Intl.NumberFormat`
`maximumFractionDigits` default is 3 for plain numbers (0 min); rounding mode default is
`"halfExpand"` (ties away from zero); `useGrouping` accepts `"always" | "auto" | "min2" | true |
false`. `RangeError` if `roundingIncrement ≠ 1` with differing min/max fraction digits.
Implication: format via `new Intl.NumberFormat(locale, { maximumFractionDigits: N })` rather than
`toFixed` (which has its own rounding of binary floats and no grouping). Tests must pin a locale
(e.g. `'en-US'`) or they become machine-dependent; the component may use `undefined` (user locale)
while tests inject `'en-US'`.
Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat
Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/resolvedOptions

### Deployment: Netlify's Next.js adapter is applied at build time, not by `netlify deploy --dir`
Netlify's current adapter (v5, OpenNext-based) supports Next.js ≥ 13.5 and is applied
automatically during a Netlify build unless pinned; Netlify's Nov-2026 changelog expects Next
16.4.5 with adapter 5.16.6, so Next.js 16 is supported. `netlify deploy --dir` is a plain upload of
a folder; `netlify build` is what runs the framework adapter locally. `ci.yml`'s preview job
uploads `.next` and deploys it with `--dir=site`, which the docs do not describe as a supported
path for an SSR build (the workflow itself marks the field `UNVERIFIED`). The job is gated behind
`DEVOS_E2E_PREVIEW=enabled` so it does not block this feature.
Source: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/
Source: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/legacy-runtime/upgrading-or-reverting-adapter/
Source: https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/
Source: https://www.netlify.com/changelog/2026-11-03-nextjs-security-vulnerabilities/

### Static export (`output: 'export'`) is viable for a client-only page
With `output: 'export'`, `next build` emits a static `out/` folder. Unsupported: dynamic routes
without `generateStaticParams`, request-reading Route Handlers, cookies, rewrites/redirects/
headers/Proxy, ISR, Cache Components, default-loader Image Optimization, Server Actions, Draft
Mode, Intercepting Routes. A converter that is a single pre-rendered client component uses none
of these, so a static export is possible and makes `netlify deploy --dir=out` a legitimate
upload. Trade-off: it forecloses Server Actions later and diverges from the CLAUDE.md template's
assumption of a server-rendered app.
Source: https://nextjs.org/docs/app/guides/static-exports
Source: https://nextjs.org/docs/app/getting-started/deploying

### Authorization acceptance item does not apply
The feature has no persisted data, no user identity, no server action, no route handler and no
env var; it is pure client-side computation. CLAUDE.md's "authorization checked server-side on
every route/server action/query" has nothing to apply to, and the PRD template's AC-2
(authorization) should be marked N/A with that justification rather than faked. Zod validation
still applies because the form field is a boundary (CLAUDE.md "Validate every boundary").
Source: https://nextjs.org/docs/app/guides/server-and-client-boundary

## Options

### O1 — Where the math lives
- **A. Pure module `src/lib/convert.ts`** (`kmToMiles`, `milesToKm`, `KM_PER_MILE`,
  `parseDistance` returning a Zod `safeParse` result, `formatDistance`). Framework-free, unit-
  testable in Node without jsdom, reused by the component. *Recommended.*
- B. Logic inline in the component. Fewer files but only testable through the DOM; violates
  "reuse before create" the moment a second consumer appears.

### O2 — Input element
- **A. `<input type="text" inputmode="decimal" autocomplete="off">`, controlled, validated via
  Zod on the string.** Best a11y (no spinbutton), bad input is observable and reportable, decimal
  keypad on mobile. *Recommended.*
- B. `<input type="number" step="any" min="0">`. Native constraint validation for free, but
  silent key dropping, accidental scroll/arrow increments, `""` for bad input makes "non-numeric"
  cases untestable, and `step`/`min` only validate on submit unless we read `validity` ourselves.

### O3 — Interaction model
- **A. Two linked fields (km and mi), bidirectional live conversion:** typing in either updates
  the other; the "source" field keeps the raw string, the derived field shows the formatted
  value. One page, no button, no form submit. *Recommended for "converts … and back".*
- B. One value field + direction toggle (`km → mi` / `mi → km`) + result read-out. Simpler state,
  explicit direction in tests, but an extra control.
- C. Form with a Convert button. Lets `aria-invalid` follow the ARIA21 "after validation" rule
  naturally, but adds a step for a trivially computable result.
  With A/B, validation should run on change but `aria-invalid`/error text should appear only once
  the field is non-empty and dirty (or on blur), per ARIA21.

### O4 — Validation rules (to be fixed in the spec)
- Required: reject empty/whitespace; reject non-decimal strings (`abc`, `1e3`, `0x10`, `12abc`,
  `1,000`); reject `NaN`/`±Infinity` (Zod does this); reject negatives (a distance; or allow and
  document — decide); cap magnitude (e.g. `≤ 1e15` or `Number.MAX_SAFE_INTEGER`) so output
  precision is honest. Optional: accept a comma decimal separator by normalising `,` → `.` before
  the regex (helps `inputmode="decimal"` users on `,`-locales; must then reject `1,000` as
  thousands grouping or define it). Trailing `.` (`"12."`) and leading `.` (`".5"`) are edge cases
  the regex must decide.

### O5 — Rounding/precision
- **A. Full-precision `number` in state, `Intl.NumberFormat` with `maximumFractionDigits` (e.g. 6)
  for display, tests pin `en-US`.** Round-trips stay accurate. *Recommended.*
- B. `toFixed(2)`: simpler, but drops precision for small values (0.001 km → "0.00 mi") and is
  not locale-aware.

### O6 — Test layers
- Unit (`tests/lib/convert.test.ts`): factor, both directions, zero, round-trip (`milesToKm(kmToMiles(x)) ≈ x`,
  `toBeCloseTo`), each validation rejection with its message.
- Component (`tests/app/converter.test.tsx`, jsdom + RTL + user-event): typing in km updates mi
  and vice versa, invalid input shows the error with `aria-invalid` + `aria-describedby`, result
  region has `role="status"`.
- E2E (`e2e/converter.spec.ts` tagged `@smoke`): load `/`, type `10` → see `6.213712`-ish, and
  one invalid-input assertion; runs against `next build && next start` locally and `BASE_URL` in CI.
- Coverage: `vitest run --coverage` with `@vitest/coverage-v8`; thresholds optional.

### O7 — Build output / hosting
- **A. Default (server) build, `.next` output.** Matches the CLAUDE.md template and Netlify's
  adapter path; keeps the door open for later server features. Preview job in `ci.yml` remains
  `UNVERIFIED` either way and is off by default.
- B. `output: 'export'` → `out/`. Makes the preview upload trivially correct and the site a pure
  static asset, but would need an ADR because it constrains future features and changes the
  `ci.yml` artifact path (which is out of this task's scope).

### O8 — Styling
- Tailwind (create-next-app default) vs plain CSS module. Either is fine for one page; Tailwind is
  the scaffold default and adds no runtime cost, but a CSS module keeps the dependency list and
  diff smaller. Not research-blocking; decide in design.

## Risks

1. **Scaffold size vs 400-line PR cap.** Bootstrapping Next.js + Vitest + Playwright + ESLint
   config + the feature in one PR will exceed 400 changed lines (lockfile is excluded, but
   configs, `tsconfig`, `eslint.config.mjs`, `globals.css`, tests are not). Plan: split into
   (1) `chore: scaffold` and (2) `feat: converter`, or label `large-pr-approved`.
2. **Node version.** `.nvmrc` is `22` (no minor). Vitest 5 requires Node ≥ 22.12.0 per vitest.dev;
   the Next.js Vitest guide summary mentioned a "Node 24.15" requirement for Vitest 5 + jsdom 31
   that vitest.dev does not corroborate — **unverified/conflicting**. `actions/setup-node` with
   `node-version-file: .nvmrc` resolves `22` to the latest 22.x, which should be ≥ 22.12, but pin
   `.nvmrc` to an explicit `22.12`+ (or use Vitest 4) to be safe. The `@types/node@24` mention in
   that guide summary is also unverified.
3. **Context7 unavailable.** Library APIs above come from official doc pages via search snippets,
   not from Context7; exact signatures (e.g. Vitest config keys, Zod `.pipe`/`.transform` chaining
   on Zod 4, `tsconfigPaths` import name) should be re-checked against installed `node_modules`
   types during implementation. Zod's default error message text for `NaN`/`Infinity` was not
   found in docs — tests should assert on our own `{ error }` strings, not Zod defaults.
4. **`pnpm test -- --coverage`** only works if `test` is `vitest run` (not watch) and
   `@vitest/coverage-v8` is a declared devDependency (otherwise Vitest prompts and CI hangs).
5. **Playwright in CI.** `ci.yml` installs `playwright install --with-deps chromium` only in the
   preview job; the `verify` job does not run e2e, so smoke tests only prove themselves locally
   until `DEVOS_E2E_PREVIEW=enabled`. The `--project=chromium` flag requires a project with that
   exact name. Playwright version/`@playwright/test` pinning not researched.
6. **Netlify preview path** (`netlify deploy --dir=site` of `.next`) is marked UNVERIFIED in
   `ci.yml` and the docs do not support it for a server build; out of scope for this task but
   will surface the first time the preview is enabled. Static export (O7-B) would resolve it at
   the cost of an ADR and a `ci.yml` change.
7. **Locale handling.** `inputmode="decimal"` may show `,` as the decimal key on some locales;
   if the spec does not allow `,`, those users cannot type a decimal. Also `Intl.NumberFormat`
   output differs by locale — tests must fix the locale, and e2e assertions should not assume
   grouping separators.
8. **Floating-point expectations in tests.** `10 / 1.609344 = 6.21371192237...`; tests must use
   `toBeCloseTo`/formatted strings, never exact equality on derived doubles.
9. **Negative distances & bounds** are a product decision not settled by any source; the spec
   must fix them (recommended: reject negatives, cap at `1e15`).
10. **ESLint/TypeScript versions.** `eslint-config-next@16` needs ESLint ≥ 9; TypeScript 7 breaks
    config loading. Exact versions `create-next-app@latest` will install today are unverified.
11. **`create-next-app` flags** `--biome` / `--react-compiler` were not confirmed; avoid them.
12. **Tailwind v4 specifics** (if scaffolded) were not researched; treat its config as unverified.
