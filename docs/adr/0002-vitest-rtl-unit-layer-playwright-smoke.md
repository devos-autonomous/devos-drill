---
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: claude-fable-5-1, auto-dev run ad-20261213-0129-a-one-page-app-that)
---

# Test with Vitest + React Testing Library for units and components, Playwright only for the `@smoke` e2e

## Context

CI requires `pnpm test -- --coverage` and `pnpm test:e2e -- --project=chromium --grep @smoke` to exist and
pass; the PRD asks for a pure module (`src/lib/convert.ts`) unit-tested, the page tested through the DOM,
and exactly one `@smoke` e2e. Playwright is fixed by the workflow. The choice is the unit/component
runner and how much of the acceptance contract each layer carries.

## Options

1. **Vitest + RTL (jsdom) for AC-1–AC-10, Playwright for AC-11 only.** Vitest is the Next.js-documented
   option alongside Jest; ESM/TS native via `@vitejs/plugin-react`; `vitest run` is non-interactive;
   `--coverage` (v8) matches the CI flag. Component tests run in milliseconds; e2e stays a single smoke.
2. **Jest + RTL.** Also documented by Next.js (`next/jest`). Needs Babel/SWC transform config, slower,
   separate coverage flag handling; no advantage for a new project.
3. **Playwright for everything (component + e2e).** One tool, real browser. Each AC costs a browser
   session (seconds), CI needs the browser install for every verify run, and the pure-function tests
   (AC-4) do not belong in a browser at all.

## Decision

Option 1. Drivers: speed of the verify loop (`devos-verify`, lefthook pre-push), alignment with the
Next.js guide, and the CI flags already fixed. Scripts: `"test": "vitest run"`, `"test:e2e": "playwright test"`.
Vitest config: `environment: 'jsdom'`, setup file importing `@testing-library/jest-dom/vitest`,
`userEvent.setup()` before `render`. Playwright config: `baseURL: process.env.BASE_URL ?? 'http://localhost:3000'`,
project `chromium`, `webServer` defined only when `BASE_URL` is unset with `reuseExistingServer: !process.env.CI`,
smoke test declared with `{ tag: '@smoke' }`.

## Consequences

- Good: AC-4 and every schema branch are plain function tests; AC-1–AC-10 are assertable through
  `getByRole`/`getByLabelText` and jest-dom matchers (`toHaveAttribute('aria-invalid', 'true')`,
  `toHaveAccessibleDescription`).
- Good: the deployed URL is what `deploy.yml` smoke-tests (no local server started when `BASE_URL` is set).
- Bad: jsdom is not a browser — focus/`inputmode` keyboard behaviour is not exercised; accepted because
  the single smoke test covers the real browser path and the attributes are asserted statically.
- Bad: Node-version coupling (Vitest 5 ≥ 22.12, jsdom per release) must be pinned by the scaffold task;
  `@testing-library/jest-dom/vitest` entry point and the `pnpm … -- --coverage` forwarding are confirmed
  on the first CI run (design *Failure modes*).
- Confirmation: `ci / verify` runs coverage; `pnpm test:e2e -- --project=chromium --grep @smoke` selects
  exactly one test; acceptance.json `test` fields point at Vitest files for AC-1–AC-10 and the Playwright
  spec for AC-11.
- Revisit if: component tests start needing real layout/browser APIs, or a second e2e tier beyond smoke appears.
