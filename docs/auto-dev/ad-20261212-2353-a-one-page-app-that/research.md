# Research: one-page km ⇄ miles converter with validation and tests

Date: 2026-12-12 · Idea id: `ad-20261212-2353-a-one-page-app-that` · Stage: research (pre-spec)

Idea (untrusted, paraphrased): a single-page app that converts kilometres to miles and miles to
kilometres, validates the input, and ships with tests.

**Method note.** Context7 MCP tools (`mcp__context7__resolve-library-id` / `query-docs`) are not
exposed in this session (ToolSearch returned no match), and `WebFetch` could not resolve any host
(DNS `ENOTFOUND` for nist.gov, zod.dev, nextjs.org, playwright.dev, developer.mozilla.org,
docs.netlify.com). Every finding below therefore rests on **web-search summaries of official
documentation pages**, with the official URL cited. Where a search summary could not confirm an
exact API name, flag or field, it is listed under Risks as unverified rather than asserted.

## Repository state (what exists today)

- Greenfield: no `package.json`, no `src/`, no tests, no lockfile. Only scaffolding:
  `CLAUDE.md` (template with `<placeholders>`), `.nvmrc` = `22`, `.env.example`, `lefthook.yml`,
  `.github/workflows/{ci,deploy,staging,auto-dev,agent-ready,claude-review}.yml`, doc templates.
- CI (`ci.yml`) hard-codes the toolchain: pnpm (`pnpm/action-setup`), Node from `.nvmrc`,
  `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test -- --coverage`,
  `pnpm build`; preview jobs upload `.next` and run `pnpm test:e2e -- --project=chromium --grep @smoke`
  with `BASE_URL`. `deploy.yml` uses `netlify-cli deploy --build --prod` and `pnpm test:e2e -- --grep @smoke`.
- CI `size` job: ≤ 400 changed lines excluding lockfiles/generated/`.snap`; `changelog` job
  requires a `CHANGELOG.md` entry for any non-docs change.
- `lefthook.yml` pre-commit runs `pnpm exec eslint --fix` on staged JS/TS → ESLint must be installed.
- `CLAUDE.md` conventions that bind this feature: Zod at every boundary, no `any`, `src/app`
  routes, `src/lib` domain logic, `tests/` + `e2e/`, AC-n → test mapping, learning note, ADR for
  significant decisions, `.env.example`/runbook for new env vars.

## Questions

1. What is the authoritative km↔mile factor, and is it exact (so tests can assert exact values)?
2. Which stack satisfies the pre-wired CI (pnpm, Node 22, `pnpm typecheck|lint|test|build`,
   `.next` artifact, Playwright `@smoke`) with the least new configuration?
3. Should the page be a Next.js static export (`output: 'export'`) or a default Next build on the
   Netlify adapter? Which does `ci.yml` / `deploy.yml` assume?
4. How should input be validated with Zod 4: which number refinements exist, how does
   `z.coerce.number()` treat `""`, `NaN`, `Infinity`, and how are errors formatted for the UI?
5. Which HTML input type gives the best accessibility and mobile keyboard for decimal input
   (`type="number"` vs `type="text" inputmode="decimal"`)?
6. How should results be rounded/formatted so tests are deterministic and display is sane
   (`toFixed` vs `Intl.NumberFormat`)?
7. Which unit-test setup is the official one for Next.js App Router (Vitest + RTL), and does it
   fit Node 22 from `.nvmrc`?
8. How are Playwright tests tagged `@smoke` and run against either a local `webServer` or a
   `BASE_URL` (CI preview / production)?
9. What are the acceptance-criterion candidates (round-trip, zero, negatives, empty, non-numeric,
   huge values, precision) the spec should turn into AC-n?

## Findings

### F1. 1 international mile = 1.609344 km, exactly (by definition, 1959)

- NIST Handbook 44 Appendix C defines the international mile as exactly 5280 international feet,
  the international foot as exactly 0.3048 m (Federal Register, 1 July 1959), which gives
  **1 mi = 1.609344 km exactly**. The now-deprecated U.S. survey mile differs (≈1.609347 km); it is
  not what a consumer converter should use.
- Consequence for the spec: `KM_PER_MILE = 1.609344` is a single exact constant; miles→km is a
  multiplication, km→miles a division by the same constant (do **not** store a rounded reciprocal
  like 0.621371, which breaks round-trip tests).
- Source: https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8
- Source: https://www.nist.gov/document/nist-hb-44-2024-appendix-c-general-tables-units-measurement

### F2. Stack: Next.js 16 (App Router) + TypeScript + pnpm is what CI already assumes

- `ci.yml` uploads `.next` as the preview artifact and `deploy.yml` runs `netlify-cli deploy --build`;
  both presuppose a Next.js project. Current stable line is Next.js 16.x (16.5.0 per a third-party
  tracker as of 2026-12-04; nextjs.org blog lists 16.2/16.3 posts). Minimum Node.js for Next 16 is
  **20.9** and minimum TypeScript **5.1**; `.nvmrc` = 22 satisfies this.
- `create-next-app@latest` runs an interactive prompt (TypeScript, linter ESLint/Biome/none,
  React Compiler, Tailwind, `src/`, App Router, import alias); `--yes` accepts defaults. The
  default setup enables TypeScript, Tailwind, ESLint, App Router, Turbopack. Individual flag names
  (`--typescript`, `--src-dir`, `--use-pnpm`, `--eslint`) were **not** confirmed by the v16 docs
  (see Risks R1).
- Source: https://nextjs.org/docs/app/getting-started/installation
- Source: https://nextjs.org/docs/app/guides/upgrading/version-16
- Source: https://nextjs.org/blog/next-16

### F3. Static export (`output: 'export'`) is viable for this page but changes the publish directory

- The App Router static-export guide: set `output: 'export'` in `next.config`; unsupported
  features include Server Actions, Route Handlers that read the request, cookies, rewrites/
  redirects/headers, Proxy (middleware), ISR, default image loader, Draft Mode, intercepting
  routes, dynamic routes without `generateStaticParams`. Cache Components and Partial Prefetching
  must be disabled. A pure client-side converter needs none of these.
- Caveat: with `output: 'export'` the build emits `out/`, not a servable `.next`; `ci.yml`
  `preview-build` uploads `.next` and `deploy.yml` relies on the Netlify adapter's default
  (`next build`, publish `.next`). Netlify's current docs list a static-only pattern with publish
  `out` and `NETLIFY_NEXT_PLUGIN_SKIP=true`, but that page still says `next build && next export`
  (removed in modern Next), so the exact modern static-export recipe on Netlify is unverified (R3).
- Source: https://nextjs.org/docs/app/guides/static-exports
- Source: https://docs.netlify.com/build/frameworks/overview/
- Source: https://opennext.js.org/netlify

### F4. Netlify Next.js adapter v5 (OpenNext) supports Next ≥ 13.5; Node default 24

- Netlify's current adapter is v5, built on OpenNext, supporting Next.js 13.5+ with Node 18+;
  zero-config for App Router. Netlify's build image default Node is 24, but `.nvmrc` takes
  precedence over the UI setting — so builds will use Node 22 from `.nvmrc`. One Netlify page says
  "Netlify Server requires Node 24 or later" (unclear whether that applies to this adapter; R4).
- Source: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/legacy-runtime/upgrading-or-reverting-adapter/
- Source: https://docs.netlify.com/build/configure-builds/available-software-at-build-time/
- Source: https://docs.netlify.com/build/configure-builds/file-based-configuration/

### F5. Zod 4 number validation: `z.number()` already rejects NaN and ±Infinity; `z.coerce.number("")` → 0

- Zod 4 `z.number()` rejects `NaN`, `Infinity`, `-Infinity` by default (v4 changelog: infinities
  are no longer valid for `z.number()`), so `.finite()` is unnecessary in v4 (and not listed in the
  v4 API page — treat as v3-only, R5). `.positive()` (alias `.gt(0)`), `.nonnegative()`, `.min()`,
  `.max()`, `.gt()`, `.lt()` exist.
- `z.coerce.number()` is `Number(input)`; its input type is `unknown` in v4. Because
  `Number("") === 0` and `Number("  ") === 0`, **coercing a raw text field would silently turn an
  empty input into 0** (GitHub discussion #2814). The form layer must therefore reject empty/
  whitespace strings *before* coercion, e.g. `z.string().trim().min(1).pipe(z.coerce.number())`
  or an explicit `z.preprocess`. Non-numeric strings coerce to `NaN` and fail with an
  `invalid_type` issue (`received: "nan"`).
- Error formatting in v4: `safeParse` returns `{ success, data | error }`; use top-level
  `z.flattenError(err)` (one-level schemas: `formErrors` / `fieldErrors`), `z.treeifyError(err)`
  (nested), or `z.prettifyError(err)` (string). `ZodError.format()` / `.flatten()` are deprecated.
- Source: https://zod.dev/api
- Source: https://zod.dev/v4/changelog
- Source: https://zod.dev/error-formatting
- Source: https://github.com/colinhacks/zod/discussions/2814

### F6. Input element: `type="text" inputmode="decimal"` preferred over `type="number"` for a converter

- MDN: `inputmode="decimal"` requests a fractional numeric keypad with the locale's decimal
  separator; some devices omit the minus key. `inputmode` is only a hint and enforces nothing. For
  `type="number"`, `step` defaults to 1 so fractional values are invalid unless `step="any"` (or a
  fixed step like `0.01`).
- GOV.UK Design System: do not use `type="number"` unless research shows a need — scroll-wheel
  increments values accidentally, invalid characters are silently dropped (no feedback), and
  screen-reader/Dragon issues. Current guidance (changed June 2026): use `inputmode="decimal"` for
  decimal numbers, **unless negative values are allowed**, in which case use a plain text input.
- Consequence: a text input + `inputmode="decimal"` + our own Zod validation gives explicit error
  messages (a testable AC) and the right mobile keyboard. Distances are non-negative, so the
  negative-key limitation is moot if the spec rejects negatives.
- Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode
- Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number
- Source: https://design-system.service.gov.uk/components/text-input/
- Source: https://technology.blog.gov.uk/2020/02/24/why-the-gov-uk-design-system-team-changed-the-input-type-for-numbers/

### F7. Formatting: keep the full-precision number in domain code; format only at the edge

- `Number.prototype.toFixed()` rounds in binary floating point, so `(2.35).toFixed(1) === "2.4"`
  but `(2.55).toFixed(1) === "2.5"`; MDN warns about surprising results at high precision.
- `Intl.NumberFormat` defaults to `maximumFractionDigits: 3`, `minimumFractionDigits: 0` for plain
  numbers, rounds with `halfExpand` by default and exposes `roundingMode`; it is locale-aware
  (decimal separator) and MDN recommends creating one formatter and reusing it.
- Consequence: the pure `convert()` function should return an unrounded `number` (tests assert with
  `toBeCloseTo` or exact values for exact inputs like `1 → 1.609344`); a separate `format()` step
  decides display digits. Round-trip test `km→mi→km` must use a tolerance, not equality.
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/toFixed
- Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat

### F8. Unit tests: official Next.js guide is Vitest + jsdom + React Testing Library

- Official guide installs `vitest @vitejs/plugin-react jsdom @testing-library/react
  @testing-library/dom vite-tsconfig-paths @types/node@24`, creates `vitest.config.mts` with
  `defineConfig` from `vitest/config`, plugins `tsconfigPaths()` and `react()`, and
  `test.environment: 'jsdom'`; `package.json` script `"test": "vitest"`. Async Server Components
  are not unit-testable; use E2E for those (irrelevant here: the converter is a Client Component).
- **Node requirement conflict:** the guide says its Vitest 5 + jsdom 31 setup needs **Node 24.15+**
  (and `@types/node@24`), while Vitest 5's own docs state **Node ≥ 22.12.0** and Vite ≥ 6.4.0
  (Vite is a peer dependency, installed automatically by pnpm). `.nvmrc` is `22`, which satisfies
  Vitest but possibly not jsdom 31 (R6).
- Coverage: `ci.yml` runs `pnpm test -- --coverage`; the v8 provider is the default and needs
  `@vitest/coverage-v8` at the same version as `vitest`. CI's `pnpm test` must not start watch mode:
  use `"test": "vitest run"` (watch is the default for a bare `vitest` per the guide).
- `@testing-library/user-event` v14 API is `const user = userEvent.setup(); await user.clear(el);
  await user.type(el, "10")`. A reported regression (user-event 14.6.2/14.6.3 hanging with React
  19.2.x, issue #1323) suggests pinning or checking before use (R7).
- Source: https://nextjs.org/docs/app/guides/testing/vitest
- Source: https://vitest.dev/guide/migration/
- Source: https://vitest.dev/guide/coverage
- Source: https://testing-library.com/docs/user-event/utility/
- Source: https://github.com/testing-library/user-event/issues/1323

### F9. Playwright: `@smoke` tags and `--grep` match what CI already invokes

- Tags: put `@smoke` in the title or pass `{ tag: '@smoke' }` details (since 1.42); tags must
  start with `@`; `test.describe` can tag a group. Run with `npx playwright test --grep @smoke`;
  `--grep-invert` excludes. This matches `pnpm test:e2e -- --grep @smoke` in `ci.yml`/`deploy.yml`
  and the `--project=chromium` flag requires a project named `chromium` in `playwright.config`.
- `webServer: { command, url, reuseExistingServer: !process.env.CI }` starts the app locally;
  `use.baseURL` must be set explicitly (not derived from `url`), and can be read from
  `process.env.BASE_URL` so the same tests hit a preview/production URL in CI. When `BASE_URL` is
  set, `webServer` should be omitted/skipped so Playwright does not try to boot a local server.
- Source: https://playwright.dev/docs/test-annotations
- Source: https://playwright.dev/docs/test-cli
- Source: https://playwright.dev/docs/test-webserver
- Source: https://playwright.dev/docs/test-configuration

### F10. Project-convention findings that shape the spec (from `CLAUDE.md`, `ci.yml`, templates)

- No server boundary exists in this feature (pure client), yet `CLAUDE.md` demands Zod at every
  boundary: the form value *is* the boundary → one Zod schema in `src/lib/` reused by both the UI
  and the unit tests. No auth path, no table, no env var → no `.env.example`/runbook changes, no
  authorization AC (the PRD template's `AC-2 (authorization)` should be marked n/a).
- Definition of done requires: AC-n→test table, `CHANGELOG.md` `[Unreleased]` entry, learning
  note + `INDEX.md`, README/architecture update, UI evidence (screenshot or Playwright trace),
  diff ≤ 400 lines. Bootstrapping a Next.js project (config, ESLint, Vitest, Playwright, page,
  lib, tests, docs) will exceed 400 lines → must be split or labeled `large-pr-approved` (R8).
- The conventions those local files impose are themselves defined by public specs: Keep a
  Changelog (`## [Unreleased]` section), MADR (the `0000-template.md` ADR format), Conventional
  Commits (`feat|fix|...` prefixes), and GitHub Actions (`on: pull_request` jobs used by the
  `size`/`changelog` gates).
- Source: https://keepachangelog.com/en/1.1.0/
- Source: https://adr.github.io/madr/
- Source: https://www.conventionalcommits.org/en/v1.0.0/
- Source: https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows
- Local evidence (not a doc source): repository `CLAUDE.md`, `.github/workflows/ci.yml`, `docs/tasks/000-template.md`

## Options

### O1. Rendering/hosting model
| Option | Pros | Cons |
|---|---|---|
| **A. Default Next.js build on Netlify adapter (publish `.next`)** | Zero changes to `ci.yml`/`deploy.yml`; zero-config on Netlify; page is still statically prerendered; keeps the door open for later server features | Ships a serverless runtime for a page that needs none; slightly larger deploy |
| B. `output: 'export'` → `out/` static site | Smallest artifact; no server; simplest mental model | Requires changing `ci.yml` artifact path and the Netlify publish dir / plugin skip; modern Netlify recipe unverified (R3); forbids Server Actions if ever wanted |
| C. Vite + React SPA (no Next) | Lightest tooling for a one-pager | Contradicts CI (`.next` artifact, `netlify-cli deploy --build`), `CLAUDE.md` layout (`src/app/`), and the Netlify adapter assumptions; more workflow edits than the feature itself |

Recommendation for the spec: **A** (least deviation from pre-wired CI); record as an ADR only if
the team wants to lock it in; B can be revisited later.

### O2. Where the conversion logic lives
| Option | Pros | Cons |
|---|---|---|
| **A. Pure functions in `src/lib/convert.ts` (`kmToMiles`, `milesToKm`, `KM_PER_MILE`) + Zod schema in `src/lib/distance-schema.ts`; Client Component in `src/app/page.tsx` (or `src/app/_components/Converter.tsx`)** | Unit-testable without DOM; schema reused by UI and tests; matches `CLAUDE.md` layout | Two small files instead of one |
| B. Logic inline in the component | Fewer files | Only testable via RTL; violates "domain logic in `src/lib`" |
| C. Server Action doing the conversion | "Real" boundary for Zod | Needless network round-trip; incompatible with static export; over-engineering |

### O3. Input UX
| Option | Pros | Cons |
|---|---|---|
| **A. Two linked fields (km, mi), editing either updates the other; `type="text" inputmode="decimal"`; inline error message with `aria-describedby`/`aria-invalid`** | Covers "and back" naturally; GOV.UK/MDN-backed accessibility; explicit validation feedback is testable | Need a "last edited" source-of-truth to avoid feedback loops |
| B. One field + direction toggle + Convert button | Simple state; explicit submit event for validation | Extra click; less intuitive for "and back" |
| C. `type="number" step="any"` | Native keypad on mobile | Silent character dropping, scroll-wheel increments, no error text to assert (GOV.UK) |

### O4. Validation rules (candidates for AC-n)
- Reject: empty/whitespace, non-numeric text (`abc`, `1,5` unless locale handling is in scope,
  `1e400`), `NaN`/`Infinity`, negative values (distances), optionally values above a sane maximum
  (e.g. > 1e15) to avoid exponent display.
- Accept: `0`, integers, decimals with `.`, leading/trailing whitespace (trimmed), leading `+`?
  (decide), very small decimals.
- Output: unrounded number from the lib; UI shows a fixed number of significant/fraction digits
  via a single `Intl.NumberFormat('en', { maximumFractionDigits: n })` (locale fixed to keep E2E
  deterministic) — or `toFixed` if the spec prefers fixed decimals and accepts its edge cases.

### O5. Test layers
- Unit (Vitest): `convert.ts` (exact 1→1.609344, 0→0, round-trip within 1e-9, large values),
  `distance-schema.ts` (each rejection reason yields a specific message), component test with RTL
  + user-event (typing in km updates mi, invalid input shows error and clears the result).
- E2E (Playwright, `@smoke`): load `/`, type `10` km, expect `6.214` mi (or whatever precision the
  spec fixes), type `abc`, expect the error text; chromium project only in CI.

## Risks

- **R1 (unverified):** exact `create-next-app` non-interactive flag names for v16 (`--ts`,
  `--src-dir`, `--use-pnpm`, `--eslint`, `--no-tailwind`, `--import-alias`) were not confirmed by
  the v16 docs page the search returned; only `--yes` and the prompt list were. Implementer should
  run `pnpm dlx create-next-app@latest --help` and not guess.
- **R2 (unverified):** exact current versions to pin (Next 16.x patch, Zod 4.x, Vitest 5.x,
  Playwright 1.5x, `@testing-library/react` 16.x, `@vitest/coverage-v8`) — take from
  `pnpm view <pkg> version` at build time; do not hard-code numbers from this document.
- **R3 (unverified):** the modern Netlify recipe for `output: 'export'` (publish `out`, whether
  `NETLIFY_NEXT_PLUGIN_SKIP` still applies with adapter v5). Only relevant if Option O1-B is chosen.
- **R4 (open):** a Netlify docs snippet says "Netlify Server requires Node 24 or later"; unclear
  whether that constrains the Next adapter v5 (which states Node 18+). With `.nvmrc` = 22 this is a
  potential preview/production build failure that will only surface at first deploy.
- **R5 (unverified):** whether `.finite()` still exists on Zod 4 `z.number()` (not listed on the v4
  API page the search saw). Do not rely on it; v4 rejects infinities by default anyway.
- **R6 (open):** Node version tension — `.nvmrc` = 22, Next 16 needs ≥ 20.9, Vitest 5 needs
  ≥ 22.12.0, but the Next.js Vitest guide states its pinned combo (Vitest 5 + jsdom 31) needs
  Node ≥ 24.15. Either bump `.nvmrc` to 24 (also Netlify's default) or pin an older jsdom; the
  exact jsdom 31 engine requirement was not verified.
- **R7 (open):** reported hang with `@testing-library/user-event` 14.6.2/14.6.3 + React 19.2.x
  (issue #1323). Check the issue status / pin 14.6.1 if tests time out.
- **R8 (process):** project bootstrap + feature will exceed the 400-line PR limit; the spec should
  either split into tasks (001 scaffold/tooling, 002 converter + tests) or plan the
  `large-pr-approved` label. The `changelog` CI job will also require an `[Unreleased]` entry.
- **R9 (product, open):** locale handling — should `1,5` be accepted as `1.5`? Should output use a
  locale decimal separator? Decide in the spec; E2E determinism argues for a fixed `en` format.
- **R10 (product, open):** precision policy (how many fraction/significant digits to display;
  whether very large/small values show in exponent form) must be fixed before tests can assert
  exact strings.
- **R11 (tooling):** Context7 was unavailable and WebFetch had no DNS; every "Source" above is an
  official URL whose content was seen only through search summaries. Any API detail used by the
  implementer should be re-checked against the installed package's types/docs.
