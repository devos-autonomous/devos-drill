# Research: one-page kilometres ⇄ miles converter with validation and tests

Run: `ad-20261213-0036-a-one-page-app-that` · Stage: Research · Date: 2026-12-13

Idea under research (untrusted input, treated as a description only): *"A one-page app that
converts kilometres to miles and back, with input validation and tests."*

Repository state at research time: **no application code exists** (no `package.json`, no `src/`,
no lockfile). The repo holds only the Dev OS scaffolding: `CLAUDE.md` (template values for the
stack: Next.js App Router, TypeScript strict, pnpm, Zod at every boundary, Netlify host),
`.nvmrc` = `22`, `lefthook.yml`, `.github/workflows/ci.yml` (`pnpm install --frozen-lockfile`,
`pnpm typecheck`, `pnpm lint`, `pnpm test -- --coverage`, `pnpm build`; preview job uploads
`.next`), `deploy.yml` (Netlify, `pnpm test:e2e -- --grep @smoke`), and empty doc templates.
So this feature is also the **project bootstrap**: the spec must choose and pin the toolchain,
not just add a page.

Sourcing note: the Context7 MCP tools were **not available in this session** (not loaded via
ToolSearch) and `WebFetch` had no DNS. Every finding below is backed by an official-documentation
URL located through web search restricted to the vendor's domain; where only the search summary
(not the page body) could be read, the claim is kept narrow and anything not confirmed is listed
under Risks as unverified.

## Questions

1. What is the authoritative conversion factor, and is it exact? (Determines the test oracle.)
2. What stack satisfies `CLAUDE.md` + `ci.yml` with the fewest moving parts for a one-page,
   client-only computation? (Next.js version, Node, pnpm, test runner, E2E runner.)
3. Where does "input validation" live when there is no server boundary, and what does the
   CLAUDE.md rule "validate every boundary with Zod" mean for a purely client-side form?
4. Which HTML input type is right for a decimal number field (accessibility, mobile keypad,
   negative numbers, locale)?
5. What are the invalid-input cases that must be rejected and how should the error be surfaced
   (WCAG 3.3.1 / 3.3.3, ARIA)?
6. How should results be rounded/formatted so tests are deterministic and float artefacts
   (e.g. `0.1 + 0.2`) do not leak into the UI?
7. What do the required CI scripts (`typecheck`, `lint`, `test -- --coverage`, `build`,
   `test:e2e -- --grep @smoke`) need in `package.json`, and are the versions compatible with
   `.nvmrc` = 22?
8. Does the project need a server at all (static export vs. default Next.js output), and how
   does that interact with Netlify and the preview job in `ci.yml`?

## Findings

### F1. The mile is exactly 1.609344 km; the US survey mile is a different unit

- NIST SP 811 Appendix B.8 lists `mile (mi) → kilometer (km)` as `1.609 344 E+00`, and NIST
  Handbook 44 Appendix C states "1 mile = 5280 feet exactly = 1.609 344 kilometers exactly".
  This derives from the 1959 international yard (0.9144 m exactly) → foot 0.3048 m → mile
  5280 ft.
- The **US survey mile** is 1.609 347 km (approx.) and is flagged separately by NIST; it must
  not be used.
- Consequence for tests: `km = mi × 1.609344` is exact in decimal; `mi = km / 1.609344` is not
  a terminating decimal (`1 km ≈ 0.621 371 192 24 mi`). The oracle for the reverse direction is
  a *division by the exact constant*, not a separately typed "0.621371" constant, otherwise
  round-trips (`km → mi → km`) drift.
- Source: https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8
- Source: https://www.nist.gov/document/nist-hb-44-2024-appendix-c-general-tables-units-measurement
- Source: https://www.nist.gov/pml/us-surveyfoot/revised-unit-conversion-factors

### F2. Next.js 16 is current: Node ≥ 20.9, TypeScript ≥ 5.1, Turbopack default, `next lint` removed

- Next.js 16 release notes: minimum Node.js 20.9.0, TypeScript 5.1.0; Node 18 dropped.
  `.nvmrc` = 22 satisfies this.
- Turbopack is the default for `next dev` and `next build`; `--webpack` opts out. No flag is
  needed in scripts.
- `next lint` and the `eslint` key in `next.config.*` were **removed in 16.0.0**; `next build`
  no longer lints. ESLint runs via the CLI with a flat `eslint.config.mjs` importing
  `eslint-config-next/core-web-vitals`; `eslint-config-next@16` needs ESLint ≥ 9 (16.4.0 added
  ESLint 10). A leftover `eslint: {}` in `next.config` is an *error*. So `pnpm lint` must be
  `eslint .`, not `next lint`.
- `create-next-app` current flags (reference updated Dec 2026): `--ts`, `--eslint`, `--app`,
  `--tailwind` (default on; negate with `--no-<flag>`), `--src-dir`, `--import-alias <alias>`
  (default `@/*`), `--empty`, `--use-pnpm`, `--yes`. Basic usage is
  `pnpm create next-app [name] [options]`.
- Source: https://nextjs.org/blog/next-16
- Source: https://nextjs.org/docs/app/guides/upgrading/version-16
- Source: https://nextjs.org/docs/app/api-reference/config/eslint
- Source: https://nextjs.org/docs/app/api-reference/cli/create-next-app
- Source: https://nextjs.org/docs/app/getting-started/installation

### F3. A controlled input with live conversion is a Client Component; no Server Action is needed

- Next.js' server/client boundary guide: use a Client Component "when the behavior requires
  browser state that changes over time, such as a controlled input"; `useState` and event
  handlers cannot run in Server Components. Put `"use client"` on a small wrapper component,
  not on the shared page/module.
- Server Actions are for mutations/server writes; a pure client-side computation has no server
  step. The docs' security guidance still applies: a `"use client"` file must not import
  server-only modules or receive private props (none exist here).
- Source: https://nextjs.org/docs/app/guides/server-and-client-boundary
- Source: https://nextjs.org/docs/app/guides/interactive-apps

### F4. Zod 4: `z.number()` rejects `NaN` and `±Infinity`; `z.coerce.number()` is `Number(input)`

- Zod 4 API: `z.number()` "allows any finite number"; `NaN` and `Infinity` fail `parse`.
  The v4 migration guide confirms `POSITIVE_INFINITY`/`NEGATIVE_INFINITY` are no longer valid
  (they were in v3), so an explicit `.finite()` is unnecessary in v4 (it existed in v3).
- `z.coerce.number()` applies `Number(value)` before validation. Because `Number("")` and
  `Number("   ")` are `0` (MDN), **coercing the raw text field would silently turn an empty
  field into a valid `0`** — the opposite of "input validation". Parse the string explicitly
  first (F6), or validate with `z.string()` → `transform`/`refine`, not `z.coerce`.
- `.safeParse()` returns a discriminated union `{ success: true, data } | { success: false,
  error: ZodError }` — the right shape for a form that must show an error instead of throwing.
  Zod 4.6 adds `.validate()` returning a boolean with type narrowing (optional, newer API).
- `z.enum([...])` validates a fixed string set; pass the array literal directly (or `as const`)
  so inference is the union, not `string` — suited to the `"km" | "mi"` direction selector.
- Source: https://zod.dev/api
- Source: https://zod.dev/v4/changelog
- Source: https://zod.dev/basics
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number

### F5. Prefer `<input type="text" inputmode="decimal">` over `type="number"` for the value field

- MDN: `type="number"` exposes role `spinbutton`; the default `step` is `1`, so `1.1` is
  *invalid* unless `step="any"`/a decimal step is set; `valueAsNumber` returns `NaN` for empty or
  unparsable input; browsers set `validity.badInput` when they cannot convert the text.
- GOV.UK Design System (and its 2020 engineering write-up) moved away from `type="number"`:
  screen readers/speech tools handle it poorly, scroll/arrow keys change the value by accident,
  large values can be rendered in exponent form, and Chrome silently drops non-numeric letters
  (except `e`) so the user gets no feedback. Current guidance (changed June 2026): use
  `inputmode="decimal"` for numbers that may contain decimals, **but not when the number can be
  negative**, because some on-screen keypads have no minus key. Whole numbers use
  `inputmode="numeric"`.
- Consequence: a text input gives the app full control over what it accepts and what error it
  shows; the app must then do all parsing/validation itself (F6). If negative distances are
  allowed, omit `inputmode`; if the spec disallows negatives (sensible for a distance),
  `inputmode="decimal"` is appropriate.
- Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number
- Source: https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/valueAsNumber
- Source: https://developer.mozilla.org/en-US/docs/Web/API/ValidityState/badInput
- Source: https://technology.blog.gov.uk/2020/02/24/why-the-gov-uk-design-system-team-changed-the-input-type-for-numbers/
- Source: https://design-system.service.gov.uk/components/text-input/

### F6. String → number parsing: `Number()` vs `parseFloat()` differ on exactly the cases that matter

- MDN: `Number("")` and whitespace-only → `0`; `Number("100a")` → `NaN` (parsing failure is
  `NaN`). `parseFloat("12abc")` → `12` (ignores trailing junk); `parseFloat("")` → `NaN`.
- Neither is a validator on its own: `Number` accepts `"0x10"`, `"1e3"`, `"Infinity"`;
  `parseFloat` accepts garbage suffixes. The robust approach is: trim → reject empty → match a
  strict decimal pattern (optional sign, digits, optional `.digits`) → `Number()` → check
  `Number.isFinite`. This yields the explicit invalid-input list: empty, whitespace,
  non-numeric text, multiple dots, trailing text, `Infinity`/`NaN` strings, exponent notation
  (allow or forbid — decide in spec), comma decimal separator (decide in spec: reject with a
  hint, or accept `,` as `.`).
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/parseFloat

### F7. Output formatting: `Intl.NumberFormat` (halfExpand, `maximumFractionDigits`) rather than `toFixed`

- MDN `toFixed()`: rounds, but "choosing a digits precision that's too high can return
  unexpected results, because decimal fractional numbers cannot be represented precisely";
  worked examples `(2.35).toFixed(1) === "2.4"` but `(2.55).toFixed(1) === "2.5"`. It also
  returns a string with a `.` decimal separator regardless of locale.
- MDN `Intl.NumberFormat`: default `roundingMode` is `halfExpand` (ties away from zero);
  default `maximumFractionDigits` for `style: "decimal"` is 3, `minimumFractionDigits` 0; other
  modes (`halfEven`, `trunc`, …) and `roundingIncrement` are available.
- Consequence: keep the pure conversion function unrounded (returns a `number`), and format at
  the UI edge with a fixed locale (e.g. `"en-GB"` or `"en"`) and an explicit
  `maximumFractionDigits` so unit tests are deterministic across machines. Tests on the pure
  function should use `toBeCloseTo` (or an epsilon) for the division direction, and exact
  equality for the multiplication direction only where the product is exactly representable.
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/toFixed
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/resolvedOptions

### F8. Unit/component tests: Vitest 5 + jsdom + Testing Library, per the official Next.js guide

- Next.js' Vitest guide (App Router, updated ~Nov 2026): install `vitest @vitejs/plugin-react
  jsdom @testing-library/react @testing-library/dom vite-tsconfig-paths` (+ `@types/node`);
  `vitest.config.mts` uses `defineConfig` from `vitest/config` with plugins `tsconfigPaths()` and
  `react()` and `test.environment: 'jsdom'`; script `"test": "vitest"`. The guide notes that
  **Vitest 5 and jsdom 31 need a newer Node than Next.js' floor** and recommends Node 24.15+.
- Vitest: default mode is run (not watch) when `process.env.CI` is set or stdin is not a TTY;
  `vitest run` forces a single run (recommended for the `test` script so hooks/CI exit).
  Coverage: provider `v8` is the default, package `@vitest/coverage-v8` must be installed;
  enable with `--coverage` (as `ci.yml` does) or `coverage.enabled`; set `coverage.include` to
  the source globs; thresholds live under `coverage.thresholds.{lines,functions,branches,statements}`.
- Vitest 5 requires Node ≥ 22.12.0 and Vite ≥ 6.4.0 (Vitest blog/migration guide).
- Testing Library: `@testing-library/jest-dom/vitest` in `test.setupFiles` gives
  `toBeInTheDocument()` etc.; add it to `compilerOptions.types` for typing. jsdom is installed
  separately from Vitest.
- Source: https://nextjs.org/docs/app/guides/testing/vitest
- Source: https://vitest.dev/guide/cli
- Source: https://vitest.dev/config/coverage
- Source: https://vitest.dev/guide/coverage
- Source: https://vitest.dev/blog/vitest-5.html
- Source: https://vitest.dev/guide/migration/
- Source: https://testing-library.com/docs/react-testing-library/setup/
- Source: https://testing-library.com/docs/ecosystem-jest-dom/

### F9. E2E: Playwright with `webServer`, `use.baseURL`, and `--grep @smoke` (as `deploy.yml`/`ci.yml` already assume)

- Next.js guide: `pnpm create playwright` scaffolds `playwright.config.ts`; set `baseURL` so
  tests can `page.goto("/")`.
- Playwright config: `webServer: { command, url, reuseExistingServer: !process.env.CI }` starts
  the app before tests; `use.baseURL` resolves relative `goto`. `grep` can be set in config or
  per project.
- CLI: `npx playwright test --grep <regex>` (alias `-g`) matches the title *and tags*, so a test
  titled or tagged `@smoke` is selected by `--grep @smoke`; `--project <name>` limits projects
  (wildcards since 1.42). Shells may require quoting. This confirms the invocations already
  hard-coded in `ci.yml` (`pnpm test:e2e -- --project=chromium --grep @smoke`) and `deploy.yml`.
  Both workflows read `BASE_URL` from the environment, so `playwright.config.ts` must map
  `process.env.BASE_URL` → `use.baseURL` and skip `webServer` when `BASE_URL` is set.
- Source: https://nextjs.org/docs/pages/guides/testing/playwright
- Source: https://playwright.dev/docs/test-webserver
- Source: https://playwright.dev/docs/test-configuration
- Source: https://playwright.dev/docs/test-cli
- Source: https://playwright.dev/docs/test-annotations

### F10. Accessible error presentation: `aria-invalid` + `aria-describedby`, polite live region, text that names the field and the fix

- WCAG 2.2 SC 3.3.1 Error Identification (A): the error must be described in text and identify
  the item in error. SC 3.3.3 Error Suggestion (AA): when a correction is known, offer it
  (e.g. "Enter a number such as 12.5"). Technique G177 = suggested correction text.
- Technique ARIA21: set `aria-invalid="true"` on the failing field *only after* validation
  runs (never pre-emptively) and link the message with `aria-describedby`.
- W3C WAI forms tutorial: a `aria-live="polite"` region announces the message once the user
  pauses typing rather than on every keystroke, which suits live (per-keystroke) conversion.
- Source: https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html
- Source: https://www.w3.org/WAI/WCAG21/Understanding/error-suggestion.html
- Source: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA21
- Source: https://www.w3.org/WAI/tutorials/forms/notifications/

### F11. Deployment: Netlify's Next.js adapter is auto-applied for Next ≥ 13.5; static export is possible but changes the output dir

- Netlify: "maintains the adapter for all Next.js versions starting from 13.5"; it is applied
  automatically at build unless pinned, and Netlify recommends not pinning. (Legacy runtime v4
  covers Next 10–13.4 only.) Whether a `netlify.toml` `publish` value is required for the
  current adapter was not confirmed from the page body.
- Next.js static export (`output: 'export'` in `next.config`) emits to `out/` (changeable via
  `distDir`) and is incompatible with Server Actions, Route Handlers that read the request,
  cookies/headers/redirects/rewrites, ISR, default image loader, Cache Components and Partial
  Prefetching. None of those are needed by this app, so export is *possible*, but `ci.yml`'s
  preview job uploads `.next`, so choosing export would require a CI edit (out of this task's
  scope unless the spec includes it).
- Source: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/
- Source: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/legacy-runtime/overview/
- Source: https://nextjs.org/docs/app/guides/static-exports

### F12. CI prerequisites in `package.json`: `packageManager` for pnpm/action-setup; `pnpm test -- --coverage`

- `pnpm/action-setup` (ci.yml uses v6.1.1 without a `version` input): the input may be omitted
  only when `package.json` has `"packageManager": "pnpm@<exact version>"` (or
  `devEngines.packageManager`); ranges are not accepted (issue #86). Otherwise the job fails
  before install. The `auto-dev.yml` workflow pins pnpm 10 and Node 24 for the orchestrator,
  which is a hint toward `pnpm@10.x`, but the project's own pin is what `ci.yml` reads.
- pnpm: "options listed after the script's name are passed to the executed script"; `pnpm test`
  ≡ `pnpm run test`, documented as `pnpm test --watch` (no `--`). The `--` form is documented
  for `pnpm it -- --watch`. Whether a leading `--` is stripped for `pnpm test -- --coverage`
  was not confirmed (see Risks) — if it is passed through, Vitest would receive a literal `--`
  argument.
- Source: https://github.com/pnpm/action-setup
- Source: https://pnpm.io/cli/run
- Source: https://pnpm.io/cli/test

### F13. Optional: property-based tests for round-trip invariants

- fast-check works in Vitest with no integration; `fc.double({ noNaN: true, noDefaultInfinity:
  true, min, max })` yields finite doubles. A property such as `|mi(km(x)) − x| ≤ ε·|x|` for
  `x ∈ [0, 1e9]` covers far more than example tables. Dev-dependency only; adds one package.
- Source: https://fast-check.dev/docs/core-blocks/arbitraries/primitives/number/
- Source: https://fast-check.dev/docs/api/interfaces/DoubleConstraints/

## Options

### O1. Stack / bootstrap

| Option | Pros | Cons |
|---|---|---|
| **A. Next.js 16 App Router (default output) + TypeScript strict + Tailwind, bootstrapped with `pnpm create next-app --ts --eslint --app --src-dir --use-pnpm --yes`** | Matches `CLAUDE.md` layout (`src/app`, `src/lib`), `ci.yml` (`.next` artifact) and Netlify adapter; official Vitest/Playwright guides target it | Heaviest toolchain for a one-page app; scaffold alone may approach the 400-line PR cap (must prune boilerplate) |
| B. Next.js 16 with `output: 'export'` | No server runtime; cheapest hosting; same code | `ci.yml` uploads `.next` not `out/` → needs CI change (scope creep); Netlify adapter handles default output anyway |
| C. Vite + React SPA | Smallest, fastest CI | Contradicts `CLAUDE.md` stack and `ci.yml`/`deploy.yml` assumptions (`.next`, Netlify Next adapter); would need ADR + workflow edits |

Recommendation: **A**. Record the stack choice in an ADR (DoD item 8) since it is the first
hard-to-reverse decision in the repo.

### O2. Where validation lives

| Option | Pros | Cons |
|---|---|---|
| **A. Pure `src/lib/conversion.ts`: `parseDistanceInput(string) → Result`, `kmToMi`, `miToKm`, with a Zod schema for the `{ value: string, unit: "km"\|"mi" }` form state (`z.string()` + `refine`/`transform`, `z.enum`)** | Unit-testable without DOM; honours "validate every boundary with Zod"; the UI only renders the `Result` | Zod is a runtime dependency for a tiny schema (acceptable per CLAUDE.md) |
| B. HTML-only validation (`type="number"`, `required`, `min`) | Zero code | F5: poor a11y, no decimal without `step`, silent letter dropping, not testable as logic |
| C. `z.coerce.number()` on the raw string | One-liner | F4: empty/whitespace → `0` passes; `"0x10"`, `"1e3"` accepted |

Recommendation: **A** (optionally plus a server action is *not* needed — F3).

### O3. Input widget

| Option | Pros | Cons |
|---|---|---|
| **A. `<input type="text" inputmode="decimal">` + own parser** | GOV.UK-backed a11y; full control of errors; mobile decimal keypad | Must forbid negatives or drop `inputmode` (F5); must write the parser (F6) |
| B. `<input type="number" step="any">` | Native spin buttons, `valueAsNumber` | F5 drawbacks; invalid text is invisible to the app in Chrome |

Recommendation: **A**, with the spec deciding whether negative values are an error (recommended:
error "Distance cannot be negative" — 3.3.3-compliant) so `inputmode="decimal"` can be kept.

### O4. Conversion UX

| Option | Pros | Cons |
|---|---|---|
| **A. Two linked fields (km, mi); typing in either updates the other; last-edited field is the source** | One page, no mode switch, "and back" is literal | Need a `source` state to avoid feedback loops; both fields validate |
| B. One value field + direction toggle (`km→mi` / `mi→km`) + result read-out | Simplest state (`value`, `unit`); result region is a natural `aria-live` target | Extra click to reverse |
| C. Single field with unit suffix parsing ("5 km") | Clever | Harder validation/spec; i18n ambiguity |

Either A or B is defensible; B has the smaller test surface and maps cleanly to a Zod schema
`{ value, unit }`. Spec should pick one and write ACs for it.

### O5. Formatting / rounding

| Option | Pros | Cons |
|---|---|---|
| **A. Unrounded pure function; `Intl.NumberFormat("en", { maximumFractionDigits: N })` at the edge** | Deterministic tests; locale-correct grouping; `halfExpand` ties | Must fix locale explicitly in tests |
| B. `toFixed(N)` | Trivial | F7 float surprises; always `.` separator |
| C. Decimal library (`big.js`/`decimal.js`) | "Exact" | Unneeded dependency for one multiply/divide; still formats via strings |

Recommendation: **A**, N ∈ {2,3} chosen in spec; show significant trailing zeros only if the
spec wants them (`minimumFractionDigits`).

### O6. Test layers

- Unit (Vitest): parser invalid-input table (F6), both conversion directions against NIST values
  (F1), round-trip property (F13, optional), formatter determinism (F7).
- Component (Vitest + jsdom + Testing Library): typing produces output; invalid input shows the
  error text, sets `aria-invalid`, links via `aria-describedby`, and clears on fix.
- E2E (`@smoke`, Playwright chromium): page loads, one happy-path conversion both ways, one
  error — required by `deploy.yml` and the preview job.

## Risks

Unverified (no source confirmed; the implementer must check before relying on it):

- **U1. `pnpm test -- --coverage` argument forwarding.** `ci.yml` hard-codes the `--` form; pnpm
  docs document `pnpm test --watch` and `pnpm it -- --watch` but not whether `pnpm test` strips a
  leading `--`. If passed through, Vitest gets a literal `--`. Verify locally with
  `pnpm test -- --coverage` before the first CI run; do **not** edit `ci.yml` to fix it (scope).
- **U2. jsdom 31 Node floor.** Secondary sources (downstream repos, jsdom v30 release entry)
  say jsdom ≥ 30 requires Node `^22.22.2 || ^24.15.0 || >=26`. `.nvmrc` = `22` resolves to the
  latest 22.x on `setup-node`, which should satisfy this, but the exact jsdom 31 engines range
  was not read from an official jsdom release note. Alternatives: pin jsdom 29, or use
  `happy-dom`.
- **U3. Netlify `netlify.toml` requirements for the current adapter** (publish dir, whether a
  `[[plugins]]` entry is needed) — the overview page body was not readable; the `.next` upload
  and `netlify deploy --dir=site` in `ci.yml` are already marked UNVERIFIED there.
- **U4. `create-next-app --yes` defaults.** The reference says `--yes` applies saved
  preferences or defaults (TS, Tailwind, ESLint, App Router, Turbopack); the exact file set it
  generates in 16.x (e.g. `eslint.config.mjs` shape, whether `next.config.ts` is used) was not
  inspected. Count generated lines against the 400-line cap after scaffolding.
- **U5. `--grep` vs `-g`.** Playwright's CLI page documents both; `ci.yml`/`deploy.yml` use
  `--grep`. Confirmed by docs text, but quoting of `@smoke` in `sh` was not tested.

Open design risks:

- **R1. PR size.** A Next.js scaffold + tests + docs (ADR, learning note, CHANGELOG, README,
  architecture) can exceed 400 changed lines (lockfile excluded). Mitigation: `--empty` /
  `--no-tailwind`, delete boilerplate assets, or split into two tasks (001 bootstrap, 002
  converter) under one PRD.
- **R2. Negative numbers vs `inputmode="decimal"`** (F5): choose one in the spec; the GOV.UK
  advice reversed in June 2026 and may change again.
- **R3. Locale of decimal separator.** Users in comma-decimal locales may type `1,5`. Decide:
  reject with a hint ("use a dot") or accept `,`. Output formatting locale must be pinned for
  deterministic tests (F7).
- **R4. Float equality in tests.** Tests that assert `toBe(0.621371...)` will be brittle; use
  `toBeCloseTo` or compare formatted strings. Round-trip tests need a relative epsilon.
- **R5. Precision/limits.** Decide a maximum magnitude (e.g. ≤ 1e15) and max decimals accepted;
  beyond `Number.MAX_SAFE_INTEGER` digits are lost silently. Zod 4's `z.number()` excludes
  `Infinity` but not huge finite values.
- **R6. Turbopack + Vitest coexistence.** Vitest uses Vite, Next uses Turbopack; they do not
  conflict per the official guide, but `vitest.config.mts` must not be picked up by Next and
  vice versa (standard setup; low risk).
- **R7. Coverage threshold.** `ci.yml` only runs `--coverage` (no threshold). If the spec adds
  thresholds, they belong under `coverage.thresholds.*` (older `coverage.lines` keys are
  obsolete).
- **R8. No PII/sensitive data** is involved; the only inputs are synthetic numbers. Keep
  fixtures synthetic per `CLAUDE.md`.
