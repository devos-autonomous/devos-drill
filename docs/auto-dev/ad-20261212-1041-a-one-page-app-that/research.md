# Research: one-page kilometres ↔ miles converter

Run: `ad-20261212-1041-a-one-page-app-that` · Class: feature · Date: 2026-12-12

Idea (untrusted input, paraphrased): a single-page app that converts kilometres to miles and back, with input validation and tests.

**Source caveat.** Context7 is not reachable from this run (the MCP tools are not loaded for any agent type, including `implementer`), and the sandbox has no outbound DNS, so no page could be fetched in full. Every finding below rests on search snippets of the official page named in its `Source:` line. Anything the snippet did not state verbatim is listed under Risks as unverified, per the brief.

## Questions

1. What is the repository's current state and which build/test contract does CI already impose on a new app (scripts, Node, package manager, e2e tags, preview deploy)?
2. What is the authoritative conversion factor, and is it exact (so tests can assert exact values)?
3. Which framework/version and which test tooling fit the CI contract on Node 22 with pnpm?
4. How should a free-text distance be validated (empty, whitespace, non-numeric, negative, NaN/Infinity, huge values, locale decimal separators) and where does Zod fit?
5. How should the result be formatted (rounding, units) so tests are deterministic?
6. Which HTML/ARIA pattern gives accessible inline validation that Testing Library and Playwright can assert?
7. Can the feature ship within the 400-changed-line PR limit given the repo has no `package.json` yet?
8. Does the Netlify preview job in `ci.yml` work with the chosen Next.js output mode?

## Findings

### The repo is an empty Dev OS scaffold; CI already fixes the script contract
- No `package.json`, `src/`, `tests/` or `e2e/` exist; `CLAUDE.md` still has placeholder stack lines ("Next.js 16 (App Router), TypeScript strict", "Package manager: pnpm", "Host: Netlify | Vercel").
- `.nvmrc` pins Node `22`. `ci.yml` `verify` runs `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test -- --coverage`, `pnpm build`; `size` fails a PR over 400 changed lines (lockfiles, `**/generated/**`, `*.snap` excluded) unless labeled `large-pr-approved`; `changelog` requires an `## [Unreleased]` entry for any non-docs change.
- The (currently disabled) preview chain uploads `.next` as the artifact, deploys it with `netlify deploy --dir=site --alias=pr-<n> --json` and reads `.deploy_url` (the workflow itself marks that field "UNVERIFIED"), then runs `pnpm test:e2e -- --project=chromium --grep @smoke` with `BASE_URL`, after `pnpm exec playwright install --with-deps chromium`.
- `lefthook.yml` pre-commit runs `eslint --fix` on staged JS/TS; pre-push runs `devos-verify` or `pnpm typecheck && pnpm lint && pnpm test`.
- CI resolves Node via `actions/setup-node` `node-version-file: .nvmrc` (so `22` means latest 22.x on the runner) and installs with `pnpm install --frozen-lockfile` (fails if the lockfile needs updating — the first PR must commit `pnpm-lock.yaml`); the preview job's `netlify deploy --dir … --alias … --json` flags are the CLI's documented deploy options.
- Local evidence: repo files `.github/workflows/ci.yml`, `.nvmrc`, `lefthook.yml`, `CLAUDE.md` (read directly in this worktree).
- Source: https://github.com/actions/setup-node#node-version-file
- Source: https://pnpm.io/cli/install#--frozen-lockfile
- Source: https://cli.netlify.com/commands/deploy/
- Source: https://lefthook.dev/configuration/index.html

### 1 international mile = 1.609 344 km, exactly
- NIST SP 811 Appendix B.8/B.9 (Length) lists `mile (mi) → kilometer (km)` as `1.609 344 E+00`; NIST marks it exact (1 mi = 5 280 ft exactly, 1 ft = 0.3048 m). The separate "mile (based on U.S. survey foot)" row is `1.609 347`; it is a different unit and out of scope.
- Consequence: define a single constant `KM_PER_MILE = 1.609344`; compute km→mi as `km / 1.609344`, not `km * 0.621371` (a rounded reciprocal would make round-trip tests fail).
- Source: https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9
- Source: https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8
- Source: https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication811e2008.pdf

### Next.js 16 requirements and the removal of `next lint`
- Minimum Node.js 20.9.0 (Node 18 dropped); TypeScript ≥ 5.1; browsers Chrome/Edge/Firefox 111+, Safari 16.4+. Node 22 (`.nvmrc`) satisfies this.
- `next lint` is removed and `next build` no longer lints; the `eslint` key in `next.config` is removed. Lint with ESLint directly (`eslint .`) — so the `pnpm lint` script must be `eslint`, not `next lint`. Codemod: `npx @next/codemod@canary next-lint-to-eslint-cli .`.
- `eslint-config-next@16` requires ESLint 9+; `@next/eslint-plugin-next` defaults to flat config. The documented `eslint.config.mjs` uses `defineConfig`/`globalIgnores` from `eslint/config`, spreads `eslint-config-next/core-web-vitals`, and adds `eslint-config-next/typescript`; default ignores cover `.next/**`, `out/**`, `build/**`, `next-env.d.ts`.
- Source: https://nextjs.org/blog/next-16
- Source: https://nextjs.org/docs/app/guides/upgrading/version-16
- Source: https://nextjs.org/docs/app/api-reference/config/eslint

### `create-next-app` can scaffold non-interactively
- Usage `pnpm create next-app [name] [options]`; documented flags include `--ts`/`--typescript` (default on), `--tailwind` (default on), `--eslint`, `--app`, `--src-dir`, `--use-pnpm`, `--skip-install`, `--yes` ("use previous preferences or defaults"). The default `--yes` setup enables TypeScript, Tailwind, ESLint, App Router, Turbopack, alias `@/*`, and writes an `AGENTS.md`.
- The current docs add interactive prompts for linter (ESLint/Biome/None), React Compiler and Cache Components; their flag names were not visible in the snippet (see Risks).
- Source: https://nextjs.org/docs/app/api-reference/cli/create-next-app
- Source: https://nextjs.org/docs/app/getting-started/installation

### Static export (`output: 'export'`) is viable for this app, with caveats
- Unsupported with static export: dynamic routes without `generateStaticParams()`, cookies, rewrites, redirects, headers, Proxy, ISR, default image loader, Draft Mode, Server Actions, intercepting routes; Route Handlers only for `GET`. Cache Components and Partial Prefetching must be disabled (`cacheComponents`, `partialPrefetching`). A one-page client-side converter needs none of the unsupported features.
- Source: https://nextjs.org/docs/app/guides/static-exports
- Source: https://nextjs.org/docs/app/api-reference/config/next-config-js/output

### Netlify runs Next.js 16 on its OpenNext adapter with zero config
- The adapter supports Next.js ≥ 13.5 (so 16.x); Netlify's changelog says upgrading from 15 needs no configuration change. Netlify advises against pinning `@netlify/plugin-nextjs` in `netlify.toml` (pinning moves the site to the legacy plugin path). Recent advisories recommend Next.js ≥ 16.4.5 (adapter ≥ 5.16.6).
- Source: https://www.netlify.com/changelog/next-js-16-deploy-on-netlify/
- Source: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/legacy-runtime/upgrading-or-reverting-adapter/
- Source: https://www.netlify.com/changelog/2026-11-03-nextjs-security-vulnerabilities/

### Zod 4: finite numbers only, unified `error` param, `coerce` is plain `Number()`
- `z.number()` "allows any finite number"; `NaN` and `±Infinity` are rejected (v4 change). Refinements `.min/.max/.positive/.nonnegative` exist on the number schema.
- `z.coerce.number()` wraps `Number(value)`; input type is `unknown` (narrow with `z.coerce.number<string>()`). The docs flag coercion surprises for booleans (`""` → `false`); they do not state the `""` case for numbers — JavaScript's `Number("")` is `0`, so empty/whitespace input would silently become 0 (see Risks). Prefer `z.string().trim().min(1)` + a decimal regex + `.transform(Number)` / `.pipe(z.number()...)` so empty and malformed input produce specific messages.
- Error customization: one `error` parameter (string or `(issue) => string | undefined`) replaces `message`/`errorMap`; a map passed to `.parse()`/`.safeParse()` has lower precedence than schema-level messages (opposite of Zod 3). Since Zod 4.6, error maps run lazily when `result.error` is first read.
- `zod.dev/error-formatting` documents helpers for flattening/treeifying issues; exact names not visible in the snippet (see Risks). Reading `result.error.issues[0].message` from `safeParse` is the minimal path.
- Source: https://zod.dev/api
- Source: https://zod.dev/v4/changelog
- Source: https://zod.dev/error-customization
- Source: https://zod.dev/error-formatting

### Vitest 5 fits Node 22 (≥ 22.12) and the CI `--coverage` flag
- Vitest 5 requires Node ≥ 22.12.0 and Vite ≥ 6.4.0. `--run` disables watch mode (script: `vitest run`). `--coverage` overrides `coverage.enabled` (default false); dot-notation options (`--coverage.provider=…`) need `--coverage.enabled` instead of bare `--coverage`. Provider defaults to V8 via `@vitest/coverage-v8` (installed manually or on first-run prompt); `coverage.thresholds` accept positive percentages or negative "max uncovered" counts, `perFile`, and glob-scoped thresholds.
- `test.environment` is documented at `vitest.dev/config/environment` (jsdom is one of the environments).
- Source: https://vitest.dev/guide/migration/
- Source: https://vitest.dev/blog/vitest-5.html
- Source: https://vitest.dev/guide/cli
- Source: https://vitest.dev/config/coverage
- Source: https://vitest.dev/guide/coverage
- Source: https://vitest.dev/config/environment

### Next.js' official Vitest guide (App Router)
- Manual TypeScript setup installs `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `vite-tsconfig-paths`, `@types/node@24`; the config uses `tsconfigPaths()` + `react()` plugins with `test.environment: 'jsdom'`.
- The guide notes Vitest 5 and jsdom 31 need a newer Node than Next's floor and recommends Node ≥ 24.15 (24.x line). It also warns async Server Components are unsupported and that the App Router navigation runtime is not present in jsdom (mock `next/navigation` if used — not needed for a one-page client component).
- Source: https://nextjs.org/docs/app/guides/testing/vitest

### Testing Library on React 19
- `@testing-library/react` v16.0.0 moved `@testing-library/dom` (and `@types/react-dom`) to peer dependencies — install both. React 19 support landed in v16.1.0 (peer ranges `^18.0.0 || ^19.0.0`).
- jest-dom with Vitest: add a setup file in `test.setupFiles` containing `import '@testing-library/jest-dom/vitest'`; v8 supports Vitest ≥ 5, v7 supports Vitest ≤ 4; the setup file should be `.ts` and `tsconfig` `types` may need the jest-dom types.
- Source: https://github.com/testing-library/react-testing-library/releases/tag/v16.0.0
- Source: https://github.com/testing-library/react-testing-library/pull/1367
- Source: https://github.com/testing-library/jest-dom/blob/main/README.md
- Source: https://testing-library.com/docs/react-testing-library/intro/

### Playwright: `@smoke` tags, `--project`, `webServer`, `baseURL`
- Tag via `test('…', { tag: '@smoke' }, …)` (v1.42+) or an `@smoke` token in the title; a `describe` tag applies to its children. Run with `--grep @smoke`; `--grep-invert` excludes; `--project` accepts names and `*`.
- `webServer: { command, url, reuseExistingServer: !process.env.CI, timeout }` starts the app; `url` must answer 2xx/3xx/400–403; set `use.baseURL` explicitly so `page.goto('/')` resolves. This lets `test:e2e` run locally against `pnpm dev`/`pnpm start` and in CI against `BASE_URL` (`baseURL: process.env.BASE_URL ?? 'http://localhost:3000'`, and skip `webServer` when `BASE_URL` is set).
- Source: https://playwright.dev/docs/test-annotations
- Source: https://playwright.dev/docs/test-cli
- Source: https://playwright.dev/docs/test-webserver
- Source: https://playwright.dev/docs/test-configuration

### HTML number input semantics matter for validation UX
- `<input type="number">` default `step` is 1 → decimals are a `stepMismatch` unless `step="any"` (or a decimal step). Empty is valid unless `required`. Non-numeric text is auto-rejected by the browser (`badInput`), so the app never sees the raw string and cannot show its own message. Accepted formats are locale dependent (`1,000.00` vs `1.000,00`).
- `inputmode="decimal"` only switches the mobile keyboard (shows the locale decimal separator) and enforces no validity rules. The Next.js Vitest guide's jsdom environment will not emulate browser number parsing, so a text input keeps tests and production on the same code path.
- Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number
- Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/step
- Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode

### Result formatting with `Intl.NumberFormat`
- `maximumFractionDigits` caps fraction digits (e.g. `4.33145` → `"4.33"` at 2); `minimumFractionDigits` defaults to 0. `style: 'unit'` formats with a unit (`unitDisplay`: `short` default, `narrow`, `long`); valid unit identifiers are those in `Intl.supportedValuesOf('unit')` (the snippet showed `kilometer-per-hour`, not `kilometer`/`mile` — see Risks).
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat

### Accessible inline validation pattern
- WAI tutorial: tie the message to the field with `aria-describedby`; put it in an `aria-live="polite"` region so screen readers read it after the user pauses. ARIA: set `aria-invalid="true"` on an invalid field (WCAG technique ARIA21 pairs it with `aria-describedby`). ARIA 1.3 (working draft) lists HTML `<output>` as a related concept of the `status` role (a polite live region), which suits the converted value.
- Testing hooks: Testing Library `getByRole('textbox', { name })`, `toBeInvalid()`/`toHaveAttribute('aria-invalid','true')`, `toHaveAccessibleDescription()`; Playwright `getByRole`/`getByLabel`, `toHaveValue`.
- Source: https://www.w3.org/WAI/tutorials/forms/notifications/
- Source: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA21
- Source: https://www.w3.org/TR/2026/WD-wai-aria-1.3-20260604/

### Property-based tests are available for the round-trip law
- fast-check `fc.double({ min, max, noNaN: true, noDefaultInfinity: true })` constrains generated doubles (defaults are unbounded with ±Infinity; `noDefaultInfinity` moves defaults to the finite extremes; `minExcluded`/`maxExcluded` exist). `@fast-check/vitest` exposes `test.prop`/`it.prop` mirroring Vitest's `test`, honoring Vitest timeouts.
- Source: https://fast-check.dev/docs/api/interfaces/DoubleConstraints/
- Source: https://fast-check.dev/docs/core-blocks/arbitraries/primitives/number/
- Source: https://fast-check.dev/docs/tutorials/setting-up-your-test-environment/property-based-testing-with-vitest/

## Options

### A. Framework
1. **Next.js 16 App Router, one `'use client'` page** (recommended). Matches the CLAUDE.md placeholder, CI's `.next` artifact and the Netlify adapter; no server code, no env vars, no database (`DATABASE_URL` in CI is a dummy and can stay unused).
2. Vite + React SPA. Smaller and faster, but `ci.yml` preview-build uploads `.next`, and CLAUDE.md/architecture assume Next; would require CI edits outside the task's scope.

### B. Output mode / hosting
1. **Default Next build (`.next`) on Netlify's zero-config OpenNext adapter** (recommended): no `netlify.toml` needed, matches the preview artifact path. Caveat: the preview job deploys the raw `.next` folder with `netlify deploy --dir`, which is not how the adapter builds; the workflow already notes "M4 adapts" — out of scope here.
2. `output: 'export'` to `out/` and deploy as plain static files. Simplest runtime, but the preview job's `path: .next` and the `.deploy_url` field would need changing; also must disable `cacheComponents`.

### C. Input element and validation
1. **`<input type="text" inputmode="decimal">` + Zod string→number schema** (recommended): the app sees every keystroke, so empty, whitespace, `abc`, `1,5`, `-3`, `1e400` each get a specific message; identical behaviour in jsdom, Playwright and production; `aria-invalid` + `aria-describedby` wired to the message.
2. `<input type="number" step="any">` + Zod on `valueAsNumber`. Native spinners and mobile keyboard for free, but malformed text is swallowed by the browser (`badInput`, `value === ""`), locale rules vary by browser, and jsdom does not emulate the parsing.
3. Zod `z.coerce.number()` directly on the field value. Least code, but `""`/whitespace coerce to `0` (JS `Number("")`), so "empty" cannot be distinguished from zero without an extra guard.

Decimal-separator policy (open): accept only `.` (document it), or normalise a single `,` to `.` before parsing. Negative distances: reject with a message (recommended; distances are non-negative). Upper bound: a documented cap (e.g. `≤ 1e15`) keeps results within exact-integer double range and avoids `Infinity` from `1e400`-style input.

### D. Interaction model
1. **Two linked fields (km and mi), editing either recomputes the other**; the edited field keeps the user's raw text, the other shows the formatted result. Natural "and back" UX; two inputs to validate.
2. One input + direction toggle (km→mi / mi→km) + read-only `<output>`. Simplest state; one validation path; "swap" button flips direction. Fewer edge cases for tests.

### E. Formatting
1. **`Intl.NumberFormat('en-US', { maximumFractionDigits: N })` with a fixed locale** for deterministic tests (unit tests pass regardless of runner locale); plus a plain-number value in a `data-` attribute or the `<output>` for exact assertions.
2. `toFixed(N)` — simpler but renders trailing zeros and no grouping; locale-blind.
3. `style: 'unit', unit: 'kilometer' | 'mile'` — nicest output, but unit identifiers unverified here and ICU data in Node/jsdom may differ from browsers.

### F. Test layers
- Unit (Vitest, node env): pure `convert.ts` (exact `1 mi → 1.609344 km`, `1 km → 1/1.609344 mi`, zero, large values), Zod schema cases (empty, whitespace, letters, negative, `NaN`, `Infinity`, exponent notation, leading `+`, decimals), optional fast-check round-trip `|mi→km→mi − x| ≤ ε·|x|`.
- Component (Vitest + jsdom + RTL + user-event + jest-dom): typing updates the result, error text appears with `aria-invalid`, swap/direction works.
- E2E (Playwright, tagged `@smoke`, `--project=chromium`): load `/`, enter `10` km, assert the mi field/`output` shows the expected value, assert no `pageerror`.
- Keep `vitest.config.ts` `environment: 'node'` by default and opt component tests into jsdom (per-file `// @vitest-environment jsdom` or `environmentMatchGlobs`) so pure-logic tests stay fast — exact option names to be checked at build time.

### G. PR sizing
`create-next-app` output plus Vitest/Playwright/ESLint config plus tests will exceed 400 changed lines even with the lockfile excluded. Options: (1) task 001 = scaffold + tooling (`skip-changelog`? no — it adds code; use `large-pr-approved` or trim generated assets), task 002 = converter feature + tests + CHANGELOG + learning note; (2) one PR with `large-pr-approved`. Option 1 keeps the feature diff reviewable.

## Risks

- **Context7 unavailable; no page fetched in full.** All findings come from search snippets of the official URLs cited. The implementer must re-check signatures against the installed package docs/types (`node_modules`) before relying on them.
- **Unverified: `create-next-app` non-interactive flags for the new prompts** (linter choice, React Compiler, Cache Components) and whether `--no-*` negation still exists in v16; `--yes` may enable Cache Components, which must be off if static export (Option B2) is chosen.
- **Unverified: static-export output directory** (`out/` is implied by the ESLint default ignores, not stated in the snippet).
- **Unverified: `netlify deploy --json` field name** for the preview URL (`deploy_url` is an API/`DEPLOY_URL` env name; the CLI's JSON shape was not documented in results). Already flagged in `ci.yml`.
- **Unverified: `z.coerce.number('')` behaviour in Zod** — inferred from JS `Number("")` = 0; avoid relying on coercion for empty detection.
- **Unverified: exact names of Zod 4 error-formatting helpers** (`flattenError`/`treeifyError`) and the `.finite()` method's presence in v4 (finite-only is the default, so it may be unnecessary).
- **Unverified: `Intl.NumberFormat` unit identifiers `kilometer`/`mile`** and ICU coverage in Node 22/jsdom; use fixed-locale plain numbers in tests.
- **Unverified: Vitest `environmentMatchGlobs` / per-file environment pragma** names in Vitest 5.
- **Unverified: pnpm `--` forwarding.** CI runs `pnpm test -- --coverage`; pnpm's handling of a literal `--` was not checked. If `--` is forwarded verbatim, Vitest may receive `-- --coverage`; mitigate by making the `test` script `vitest run --coverage`-safe or by verifying locally before the first push.
- **Node version floor mismatch.** `.nvmrc` says `22` (no patch). Vitest 5 needs ≥ 22.12.0 and the Next.js guide recommends Node ≥ 24.15 for Vitest 5 + jsdom 31. `actions/setup-node` resolves `22` to the latest 22.x (fine), but a developer on an older 22.x would fail; consider pinning `22.12`+ in `.nvmrc` (a one-line change) or using Vitest 4 / jsdom 30 — versions to be confirmed at install time.
- **`pnpm lint` must be `eslint .`**: `next lint` is gone in 16; `eslint-config-next@16` needs ESLint ≥ 9 and flat config; TypeScript 7 breaks `eslint-config-next` loading (stay on TS 5.x/6.x).
- **`@vitest/coverage-v8` must be a devDependency**, otherwise `pnpm test -- --coverage` prompts/fails in CI.
- **Preview deploy path mismatch**: the preview job ships raw `.next` via the CLI, which is not an adapter build; it is disabled (`DEVOS_E2E_PREVIEW` unset) and explicitly deferred to "M4", so the first `@smoke` run in CI will only happen once that job is fixed. Local `test:e2e` must therefore work via `webServer` so the AC can still be proven (Playwright trace as UI evidence).
- **Sandbox has no network**: `pnpm install` and `playwright install` cannot run in this research environment; the Build stage must confirm the registry is reachable from its runner.
- **Floating-point presentation**: `km / 1.609344` yields values like `6.2137119223733395`; tests must assert either the exact double (`toBe`) or `toBeCloseTo` with explicit precision, and the UI must round for display without rounding the stored value. Inputs ≥ 2^53 lose integer precision; exponent notation (`1e3`) and `-0` need an explicit accept/reject decision in the AC.
- **Scope/size**: the scaffold alone likely breaches the 400-line gate (see Option G); the plan must split or label deliberately.
- **No sensitive data** is involved (synthetic numeric input only); no new env vars expected, so `.env.example`/runbook changes should be nil.
