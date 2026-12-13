---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed # accepted at Gate 2 (design review) of run ad-20261213-0036
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research.md F2, F8, F9, F11, F12 (official Next.js, Vitest, Playwright, Netlify, pnpm docs)
informed: implementer and test-engineer agents of the Build stage
---

# Bootstrap the project on Next.js 16 App Router (default output) with Vitest and Playwright

## Context and Problem Statement

The repository has no application code: only `CLAUDE.md` (template stack: Next.js App Router,
TypeScript strict, pnpm, Netlify), `.nvmrc` = 22, `ci.yml` (which runs `pnpm typecheck`, `pnpm lint`,
`pnpm test -- --coverage`, `pnpm build`, uploads `.next` for previews, and runs
`pnpm test:e2e -- --project=chromium --grep @smoke` with `BASE_URL`) and `deploy.yml` (Netlify,
same E2E command). The first feature, a one-page client-only converter
(`docs/prd/km-mi-converter.md`), is far smaller than that toolchain. Which stack and test tooling
should the first commit pin, given that this choice is the hardest thing in the repo to reverse?

## Decision Drivers

* Compatibility with `ci.yml`/`deploy.yml` as they are: both workflows are out of this task's
  scope and must not be edited.
* Conformance with the layout and stack `CLAUDE.md` already prescribes (`src/app`, `src/lib`).
* Node 22.x (from `.nvmrc`) must satisfy every tool's floor.
* The 400-changed-line PR cap (`ci / size`): the scaffold must stay small.
* Official-guide support, so the implementer never guesses a config shape (`CLAUDE.md`: check docs,
  never guess a signature).

## Considered Options

* A. Next.js 16 App Router, default (server-capable) output, TypeScript strict, pnpm with exact
  `packageManager` pin, ESLint 9 flat config, Vitest + jsdom + Testing Library, Playwright
  chromium — scaffolded with `create-next-app --ts --eslint --app --src-dir --empty --no-tailwind
  --import-alias "@/*" --use-pnpm`
* B. Next.js 16 with `output: "export"` (pure static site)
* C. Vite + React single-page app

## Decision Outcome

Chosen option: "A", because it is the only option that satisfies `ci.yml`, `deploy.yml` and
`CLAUDE.md` without editing any of them, every piece has a current official guide (Next.js 16
Vitest and Playwright guides target exactly this combination), and the `--empty --no-tailwind`
scaffold keeps the first PR near the size cap. The trade-off accepted is a heavier toolchain than
a one-page app strictly needs.

Sub-choices fixed with it (each has no credible alternative under the drivers, so no separate ADR):

* `lint` = `eslint .` with `eslint.config.mjs` (`next lint` was removed in Next 16; a leftover
  `eslint` key in `next.config.*` is an error).
* `test` = `vitest run`; `test:e2e` = `playwright test` with `BASE_URL` → `use.baseURL` and
  `webServer` (`pnpm start`) only when `BASE_URL` is unset — exactly what both workflows assume.
* `typecheck` = `next typegen && tsc --noEmit`, because `next-env.d.ts` is generated and gitignored
  and AC-13 runs `typecheck` on a clean checkout before `build`.
* `packageManager: "pnpm@10.<exact>"`: `pnpm/action-setup` without a `version` input accepts only an
  exact pin.
* No Tailwind: one small `globals.css` is enough for a single form and saves scaffold lines.
* Version floors: Vitest 5 and jsdom 31 need a recent Node 22.x; if the Node that `.nvmrc`
  resolves to on `setup-node` is below either floor, the implementer pins Vitest 4 / jsdom 29
  (PRD U2) rather than touching `.nvmrc`.

### Consequences

* Good, because `ci / verify`, the preview jobs and `deploy.yml` work unchanged; the Netlify
  adapter is applied automatically for Next ≥ 13.5.
* Good, because future features that need a server (a shared-link route, an API) have a home
  without a migration; `CLAUDE.md`'s Zod-at-every-boundary rule then applies as written.
* Bad, because the runtime and dev dependencies are large for one page; install and build take
  longer than a Vite SPA would.
* Bad, because the scaffold plus tests plus required docs can exceed 400 lines; the Tasks stage may
  need to split into `001-bootstrap` + `002-converter` or the owner applies `large-pr-approved`.
* Follow-up: owner replaces the `<placeholders>` in `CLAUDE.md` (product name, stack, host) once
  this ADR is accepted; `netlify.toml` requirements (research U3) are confirmed at M4.

### Confirmation

AC-13 in `docs/tasks/km-mi-converter/acceptance.json`: on a clean checkout with the `.nvmrc` Node,
`pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test -- --coverage`,
`pnpm build`, `pnpm exec playwright install chromium` and
`pnpm test:e2e -- --project=chromium --grep @smoke` all exit 0 and at least one `@smoke` test
runs. `ci / verify` runs the same sequence on every PR.

## Pros and Cons of the Options

### A. Next.js 16 App Router, default output, Vitest + Playwright

* Good, because it matches `CLAUDE.md`, `ci.yml` (`.next` artifact) and Netlify's auto-applied
  adapter with zero workflow edits.
* Good, because official Next.js guides exist for exactly this Vitest and Playwright setup.
* Neutral, because Turbopack (Next) and Vite (Vitest) coexist; `vitest.config.mts` is not read by
  Next and `next.config.ts` is not read by Vitest.
* Bad, because it is the heaviest option for a client-only page.

### B. Next.js 16 with `output: "export"`

* Good, because there is no server runtime at all and hosting is the cheapest possible.
* Good, because the application code would be identical to A.
* Bad, because export emits `out/`, while `ci.yml preview-build` uploads `.next`; switching needs a
  CI edit that this task may not make. Rejected because the default output already deploys
  statically-prerendered pages through the Netlify adapter, so export buys nothing now.

### C. Vite + React SPA

* Good, because it is the smallest and fastest toolchain for this feature.
* Bad, because it contradicts the stack in `CLAUDE.md` and both workflows' assumptions (`.next`
  artifact, Next adapter on Netlify); it would require workflow edits and a CLAUDE.md rewrite.
  Rejected because the repository's conventions, not the feature, set the stack.

## More Information

* Revisit if: a second project convention emerges that favours static export (e.g. the owner
  moves off Netlify to plain object storage), or the preview job is changed to upload `out/`.
* Learn more: Next.js server/client component boundary; Playwright `webServer` vs `BASE_URL`
  patterns · sources checked (2026-12-13, via research.md): Next.js 16 release notes and
  upgrade guide, `create-next-app` CLI reference, Next.js Vitest and Playwright guides, Vitest 5
  blog/migration guide, Playwright `test-webserver` and `test-cli` docs, Netlify Next.js overview,
  `pnpm/action-setup` README, `pnpm run` docs.
