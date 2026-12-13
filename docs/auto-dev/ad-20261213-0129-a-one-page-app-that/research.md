# Research: one-page km ↔ miles converter with validation and tests

Run: `ad-20261213-0129-a-one-page-app-that` · Class: feature · Date: 2026-12-13

Context from the repository (read, not fetched): this checkout is a bare Dev OS template. There is
no `package.json`, no `src/`, no lockfile and no tests; `CLAUDE.md` is still the placeholder
(`<Framework and version, e.g. Next.js 16 (App Router), TypeScript strict>`). The CI contract that
any implementation must satisfy is already fixed by `.github/workflows/ci.yml` and `deploy.yml`:

- Node from `.nvmrc` = **22**; package manager **pnpm** (`pnpm/action-setup`, `pnpm install --frozen-lockfile`).
- `pnpm typecheck`, `pnpm lint`, `pnpm test -- --coverage`, `pnpm build` must all exist and pass.
- `pnpm test:e2e -- --project=chromium --grep @smoke` with `BASE_URL` env, after `pnpm exec playwright install --with-deps chromium`.
- Preview job uploads `.next` as the build artifact; production deploy is `netlify-cli deploy --build --prod`.
- PR diff ≤ 400 changed lines excluding lockfiles / `**/generated/**` / `*.snap`; a code PR needs a `CHANGELOG.md` entry.
- `lefthook.yml` runs `eslint --fix` on staged JS/TS files and `devos-verify` (or typecheck+lint+test) on push.

Tooling note: Context7 MCP tools were not present in this session and page fetches failed on DNS
(`ENOTFOUND`), so every source below is an official-documentation URL surfaced by web search; the
page text itself could not be read. API specifics that a search summary did not confirm verbatim
are listed under Risks as unverified.

## Questions

1. What stack satisfies the pre-existing CI/deploy contract (Node 22, pnpm, `.next` artifact, Netlify, Playwright `@smoke`) with the least new surface?
2. What is the exact km ↔ mile factor, and which "mile" (international vs U.S. survey)?
3. How should input be parsed and validated (empty, whitespace, `1e3`, `NaN`, `Infinity`, negative, huge values, locale decimal comma) and with which library (CLAUDE.md says Zod at every boundary)?
4. How should results be rounded/displayed so that round-tripping km → mi → km does not drift visibly, and `toFixed` floating-point surprises are avoided?
5. What does an accessible validation UI need (WCAG 3.3.1, `aria-invalid`, `aria-describedby`, live region, `inputmode`)?
6. What test layers are needed: pure conversion unit tests, component tests (React Testing Library under Vitest/jsdom), and a Playwright `@smoke` e2e that CI already expects?
7. Does Next.js 16 still provide `next lint`, and what does `pnpm lint` need to run?
8. Node 22 vs the Node versions required by Vitest 5, jsdom, Playwright and Next.js 16 — any conflict with `.nvmrc`?
9. Should the page be a Next.js static export (`output: 'export'`) or rely on Netlify's Next.js adapter?

## Findings

### The international mile is exactly 1.609 344 km; the survey mile is retired
- NIST SP 811 Appendix B.9 lists `mile → kilometer: 1.609 344` and `mile (based on U.S. survey foot) → kilometer: 1.609 347`. The international mile is 5280 international feet = 1 609.344 m exactly (1959 yard/pound agreement).
- NIST retired the U.S. survey foot effective 2022-12-31; survey-based factors are for legacy data only.
- Implication: hard-code `KM_PER_MILE = 1.609344` as the single constant and derive miles = km / 1.609344 (do not store a rounded 0.621371 reciprocal, which would make round-trips drift).
- Source: https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9
- Source: https://www.nist.gov/pml/us-surveyfoot/revised-unit-conversion-factors
- Source: https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication811e2008.pdf

### Next.js 16 removed `next lint`; `pnpm lint` must call ESLint directly with flat config
- Next.js 16 upgrade guide: `next lint` is removed, `next build` no longer lints, and the `eslint` key in `next.config` is gone. Install `eslint` + `eslint-config-next`, create `eslint.config.mjs` using `defineConfig`/`globalIgnores` from `eslint/config`, spread `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`, ignore `.next`, `out`, `build`, `next-env.d.ts`; script `"lint": "eslint ."`.
- `eslint-config-next@16` requires ESLint ≥ 9; `eslint-config-next@16.4.0+` supports ESLint 10. Docs recommend `eslint-config-prettier` if Prettier is used, and warn that TypeScript 7 as `typescript` breaks typescript-eslint loading (keep TS 6 API for lint).
- Minimum Node.js for Next.js 16 is 20.9 (so Node 22 from `.nvmrc` is fine). `create-next-app` supports `--ts --eslint --app --src-dir --use-pnpm --yes`, plus `--biome` / `--no-linter`.
- Next.js 16.4 (2026-10-06) is the current minor documented on the blog; a security advisory covers 16.0.0–16.4.0 (fixed 16.4.1) and Netlify's Nov-2026 advisory cites 16.4.5. A 16.5 line exists per a Vercel blog post but no release notes were found.
- Source: https://nextjs.org/docs/app/guides/upgrading/version-16
- Source: https://nextjs.org/docs/app/api-reference/config/eslint
- Source: https://nextjs.org/docs/app/getting-started/installation
- Source: https://nextjs.org/docs/app/api-reference/cli/create-next-app
- Source: https://nextjs.org/blog/next-16-4

### Vitest + React Testing Library is the Next.js-documented unit/component layer
- Next.js "How to set up Vitest" guide: dev-deps `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/jest-dom`, `vite-tsconfig-paths`; config file `vitest.config.mts` with `defineConfig` from `vitest/config`, `test.environment: 'jsdom'`; script `"test": "vitest"`. Vitest cannot render async Server Components and does not run App Router navigation; the converter page is a client component, so this is not a blocker.
- The guide notes Vitest 5 and jsdom 31 need a newer Node than Next's minimum and suggests Node 24.15+ — see Risks (Node 22 conflict).
- Vitest 5 itself requires Node ≥ 22.12.0 and Vite ≥ 6.4.0 as a required peer dependency.
- Watch mode defaults to `!process.env.CI && process.stdin.isTTY` and is off when an AI agent is detected; docs still recommend `vitest run` / `--run` for non-interactive callers. Use `"test": "vitest run"` so `devos-verify` and lefthook never hang.
- Coverage: default provider is v8 (`@vitest/coverage-v8`); `--coverage` enables it; `coverage.thresholds` accepts `lines/functions/branches/statements`, `perFile`, and glob-scoped thresholds (globs do not inherit `perFile` in 5.0).
- Testing Library: call `userEvent.setup()` before `render`; use the instance's methods. For Vitest matchers import `@testing-library/jest-dom/vitest` (documented in a sibling framework guide, see Risks).
- Source: https://nextjs.org/docs/app/guides/testing/vitest
- Source: https://vitest.dev/guide/migration/
- Source: https://vitest.dev/config/watch
- Source: https://vitest.dev/config/coverage
- Source: https://testing-library.com/docs/user-event/intro/
- Source: https://testing-library.com/docs/react-testing-library/example-intro/

### `pnpm test -- --coverage` forwards args; the literal `--` handling is undocumented
- pnpm docs: options after the script name are passed to the script (`pnpm run watch --no-color` → `webpack --watch --no-color`); `pnpm test --watch` is the documented form. The docs do not state whether a literal `--` is stripped or forwarded. CI already uses `pnpm test -- --coverage` and `pnpm test:e2e -- --grep @smoke`, so the chosen test commands must tolerate a stray `--` argument or the workflow must be verified on a real run.
- Source: https://pnpm.io/cli/run
- Source: https://pnpm.io/13.x/cli/test

### Zod 4: `z.number()` is finite by default; string → number needs an explicit transform
- Zod 4 `z.number()` accepts only finite numbers; `NaN`, `Infinity`, `-Infinity` are rejected (v4 changelog: ±Infinity no longer valid). `z.number().finite()` was the Zod 3 opt-in; it is redundant in v4.
- `z.coerce.number()` is documented as `Number(value)`; note `Number("")` and `Number("  ")` are `0`, which would silently turn an empty field into "0 km" — so coerce is the wrong choice for a form field. Prefer `z.string().trim()` + `.transform(Number)` or a `.refine`, then `.pipe(z.number().nonnegative().max(...))`.
- Error customisation uses the unified `error` param (string or function); `safeParse` returns `{ success, data | error }`; helpers `z.treeifyError` / `z.prettifyError` / `z.flattenError` format issues.
- Source: https://zod.dev/api
- Source: https://zod.dev/v4/changelog
- Source: https://zod.dev/error-customization

### JS number parsing and formatting semantics (MDN)
- `parseFloat("12px")` = 12 (ignores trailing junk) whereas `Number("12px")` = NaN; `parseFloat("")`/`parseFloat("  ")` = NaN whereas `Number("")` = 0. For strict validation, `Number()` on a trimmed, non-empty string (or a regex pre-check) is safer than `parseFloat`.
- `Number.isFinite` does no coercion (`Number.isFinite("0")` is false); global `isFinite` coerces.
- `toFixed` rounds the stored binary value, so e.g. `(2.449999999999999999).toFixed(1)` → `'2.5'`; it returns the strings `"Infinity"`/`"NaN"` for non-finite input — never call it before validation.
- `Intl.NumberFormat` `maximumFractionDigits` default is `max(minimumFractionDigits, 3)` for plain numbers and rounds excess digits; `roundingPriority` governs conflicts with significant-digit options. Use it (or `toLocaleString`) for display with grouping, keep raw numbers in state.
- `inputmode="decimal"` shows a keyboard with the locale decimal separator and *may* lack a minus key; it enforces no validity. `<input type="number">` treats non-whole decimals as invalid unless `step` is set, and browsers mangle locale input — so `type="text" inputmode="decimal"` with own parsing is the common recommendation.
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/parseFloat
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isFinite
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/toFixed
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat
- Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode
- Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number

### Accessible error handling: WCAG 3.3.1 via ARIA21 + ARIA19
- SC 3.3.1: an automatically detected input error must be identified and described in text. Sufficient techniques: ARIA21 (`aria-invalid="true"` set only after validation; omit or `false` otherwise) with the message linked by `aria-describedby`; ARIA19 (`role="alert"` / `aria-live` region that is present in the DOM at load, `aria-atomic="true"` for iOS VoiceOver re-announcements).
- Implication for tests: assert `aria-invalid`, the describedby link, and the live-region text from Testing Library queries and from Playwright.
- Source: https://www.w3.org/WAI/WCAG22/Understanding/error-identification
- Source: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA21.html
- Source: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA19.html

### Playwright: `baseURL`, `webServer`, tags and `--grep`
- `use.baseURL` lets tests call `page.goto('/')`; `webServer: { command, url, reuseExistingServer: !process.env.CI }` starts the app locally and never reuses a stray server in CI. A `webServer` can also be scoped inside one project.
- `--grep` matches against "project name, file name, describe name, test name and tags", so `test('…', { tag: '@smoke' }, …)` is selectable by `--grep @smoke` as CI expects; tags must start with `@`. `-gv` was removed in 1.54 (use `--grep-invert`).
- Node requirement: latest 22.x, 24.x or 26.x (1.65 stopped testing Node 20) — compatible with Node 22.
- For the CI preview/prod jobs `BASE_URL` is injected; the config should set `baseURL: process.env.BASE_URL ?? 'http://localhost:3000'` and only define `webServer` when `BASE_URL` is unset so the deployed URL is tested rather than a local server.
- Source: https://playwright.dev/docs/test-configuration
- Source: https://playwright.dev/docs/test-webserver
- Source: https://playwright.dev/docs/api/class-testconfig
- Source: https://playwright.dev/docs/intro

### Netlify runs Next.js 16 on the OpenNext adapter with no `netlify.toml` plugin entry
- Netlify supports Next.js 13.5+ (incl. 16, announced Oct 2025) on its OpenNext-based adapter, applied automatically at build; the legacy `[[plugins]] package = "@netlify/plugin-nextjs"` entry should be removed, and pinning the adapter opts out of automatic security fixes (Nov-2026 advisory: Next ≥ 16.4.5 and adapter 5.16.6).
- Static alternative: Netlify's framework table lists a static-only Next.js setup with publish dir `out` and `NETLIFY_NEXT_PLUGIN_SKIP=true`; on current Next.js the `next export` command is gone and `output: 'export'` in `next.config` makes `next build` emit `out/`.
- Note the repo's `ci.yml` preview job uploads `.next`, i.e. it assumes the adapter path, not a static export; choosing static export would require changing that workflow (out of scope for this feature unless the task says so).
- Source: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/legacy-runtime/upgrading-or-reverting-adapter/
- Source: https://www.netlify.com/changelog/next-js-16-deploy-on-netlify/
- Source: https://www.netlify.com/changelog/2026-11-03-nextjs-security-vulnerabilities/
- Source: https://docs.netlify.com/build/frameworks/overview/
- Source: https://nextjs.org/docs/app/guides/static-exports

### Next.js static export constraints (if chosen)
- `output: 'export'` writes `out/`; unsupported: server actions, cookies, headers, redirects/rewrites, proxy, ISR, draft mode, intercepting routes, dynamic routes without `generateStaticParams`, default image loader; Cache Components / Partial Prefetching must be disabled. `next dev` errors on any of them. A pure client-side converter uses none of these.
- Source: https://nextjs.org/docs/app/guides/static-exports

### Node 22 is still in Maintenance LTS until 2027-04-30
- Node release schedule: 22.x "Jod" maintenance LTS, EOL 2027-04-30; 24.x active→maintenance 2026-10-20, EOL 2028-04-30; 26.x LTS since 2026-10-28. `.nvmrc`=22 is supported by Next 16 (≥20.9), Vitest 5 (≥22.12), Playwright (22.x), and jsdom 29 (≥22.13) / jsdom 30.1 (`^22.22.2`) — but only on sufficiently new 22.x patches, which `setup-node` resolves to the latest 22.x.
- Source: https://github.com/nodejs/release
- Source: https://nodejs.org/en/about/previous-releases
- Source: https://github.com/jsdom/jsdom/releases/tag/v29.0.0

## Options

### A. Next.js 16 App Router + TypeScript strict + Zod + Vitest/RTL + Playwright, deployed via Netlify adapter (recommended)
- Matches the CLAUDE.md template, `ci.yml` (`.next` artifact, `pnpm build`), `deploy.yml` (`netlify deploy --build --prod`), and all documented guides above.
- Page is a single `'use client'` component under `src/app/page.tsx`; conversion + validation live in `src/lib/convert.ts` (pure, 100 % unit-testable, no DOM); UI tests via RTL; one `@smoke` Playwright test.
- Trade-offs: largest dependency footprint (Next, React, Vite, Vitest, Playwright) and the bootstrap diff will exceed 400 lines (config files + lockfile excluded only for the lockfile) → may need `large-pr-approved` or splitting into "scaffold" and "feature" tasks.

### B. Same as A but `output: 'export'` static site
- Zero server runtime, cheapest hosting, no adapter security surface; feature needs nothing server-side.
- Trade-offs: `ci.yml` uploads `.next` and the Netlify framework detection/publish dir would have to point at `out` — a workflow change outside the idea's scope; Cache Components (default on in new `create-next-app` projects) must be disabled.

### C. Vite + React SPA (no Next.js)
- Smallest footprint for a one-page app; Vitest is native.
- Trade-offs: contradicts the CLAUDE.md stack template, `ci.yml` artifact path (`.next`), Netlify Next.js runtime assumptions, and the `/dev:*` skills that assume App Router; would require editing CI. Rejected unless the owner changes the stack decision (would need an ADR).

### Validation design options
- **V1 (recommended)** `type="text" inputmode="decimal"`; Zod schema: `z.string().trim().min(1, 'Enter a distance').refine(s => /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s), 'Enter a number')` → `.transform(Number).pipe(z.number().nonnegative().max(1e15))`. Explicit, locale-independent, testable; rejects `""`, `"abc"`, `"12px"`, `NaN`, `Infinity`, negatives.
- **V2** `<input type="number">` + `z.coerce.number()`: less code but `Number("")=0` silently converts an empty field, browsers block/strip locale input, and `step` must be set for decimals. Rejected.
- **V3** accept a decimal comma (`"1,5"`) by normalising `,`→`.` before parsing: nicer for EU users but ambiguous with thousands separators; propose as a documented non-goal or an explicit AC, not an implicit behaviour.

### Rounding / display options
- **R1 (recommended)** keep full-precision number in state, display with `Intl.NumberFormat(undefined, { maximumFractionDigits: 4 })` (or a fixed `en-US` locale for deterministic tests). Round-trip test asserts `|km → mi → km − km| < 1e-9`.
- **R2** `toFixed(2)` strings in state — simplest, but accumulates error on bidirectional editing and `toFixed` binary-rounding surprises are testable failure cases. Rejected.

### Interaction options
- **I1** two linked fields (edit either side, other updates live) — the "and back" in the idea with one state value `{ value, unit }`.
- **I2** one input + direction toggle (km→mi / mi→km) + result — simpler state, one validation path. Either satisfies the idea; I2 has fewer edge cases (no "which field was last edited" logic).

## Risks

- **Unverified: Node 22 vs Vitest 5 + jsdom 31.** The Next.js Vitest guide suggests Node ≥ 24.15 for Vitest 5 + jsdom 31; Vitest 5 itself documents ≥ 22.12, jsdom 30.1 documents `^22.22.2 || ^24.15.0`. jsdom 31's `engines` field was not found. Mitigation: pin jsdom to a version whose engines include 22.x (or bump `.nvmrc` to 24 via its own small PR — `deploy.yml`/`ci.yml` read `.nvmrc`), and check `pnpm install` warnings on Node 22.
- **Unverified: `pnpm test -- --coverage` literal `--`.** pnpm docs do not say whether `--` is stripped. If forwarded, `vitest run -- --coverage` may treat `--` as a filter. Verify once on CI; fall back to editing the script, not the workflow.
- **Unverified: `@testing-library/jest-dom/vitest` entry point.** Only seen in a sibling-framework guide; confirm it exists in the installed version before relying on it.
- **Unverified: exact Zod 4 behaviour of `z.coerce.number()` on `""`/`NaN`** (inferred from `Number()` semantics, not confirmed by the doc summary). Option V1 avoids coerce entirely.
- **Unverified: exact `create-next-app@16` defaults** (Cache Components on by default per the 16.4 blog, Tailwind/Turbopack prompts). Run non-interactively with explicit flags and inspect the generated `next.config.ts`; delete anything the task does not need.
- **Unverified: latest Next.js patch.** Evidence of 16.4.5/16.4.6 (security) and a 16.5 line; pin to the latest 16.x that `pnpm` resolves and avoid 16.0.0–16.4.0 (advisory).
- **Diff-size gate.** Bootstrapping Next + Vitest + Playwright + configs will exceed 400 changed lines even excluding the lockfile; plan two tasks (scaffold/CI-green first, then the converter feature) or request `large-pr-approved`.
- **CI contract drift.** `ci.yml` assumes `.next`, `pnpm test:e2e -- --project=chromium --grep @smoke`, and `BASE_URL`; the Playwright config must honour `BASE_URL` and define a `chromium` project or the (currently disabled) preview smoke job will fail when enabled.
- **Netlify adapter security.** Do not pin `@netlify/plugin-nextjs`; Netlify's Nov-2026 advisory says upgrading Next alone does not fix the middleware issue on Netlify. This app has no middleware/proxy, which limits exposure.
- **Lint toolchain coupling.** `eslint-config-next` needs ESLint ≥ 9 and a TypeScript 6-compatible API; installing TypeScript 7 as `typescript` breaks lint config loading.
- **Numeric edge cases not yet decided (need ACs):** negative distances (reject vs allow), upper bound (e.g. `1e15` to stay well inside `Number.MAX_SAFE_INTEGER` precision), scientific notation input, decimal-comma input, leading `+`, and whether `0` is a valid input. Each should become an explicit AC with a test.
- **Context7 unavailable in this session** — all library claims rest on official-doc search summaries, not on fetched page text; the implementer should confirm signatures against the installed packages' types before use.
