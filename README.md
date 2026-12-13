# devos-drill
Dev OS autonomy drills (throwaway). The app is a one-page kilometre ⇄ mile converter
(Next.js 16 App Router, React 19, TypeScript strict).

## Requirements
- Node `>=22.12` (`.nvmrc` says `22`; `.npmrc` sets `engine-strict` so an older Node fails the install)
- pnpm (version pinned by `packageManager` in `package.json`; enable with `corepack enable`)

## Commands
| Purpose | Command |
|---|---|
| Install | `pnpm install --frozen-lockfile` |
| Dev server | `pnpm dev` (http://localhost:3000) |
| Typecheck | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Unit/component tests | `pnpm test` (add `-- --coverage` for the v8 report) |
| Production build | `pnpm build` |
| E2E | `pnpm test:e2e` (see below) |

## End-to-end tests
1. One-time browser install: `pnpm exec playwright install chromium`.
2. Run `pnpm build` first: without `BASE_URL`, Playwright starts the built app with `pnpm start`
   on port 3000 (an already running server there is reused locally).
3. `pnpm test:e2e --grep @smoke` runs the smoke subset.

`BASE_URL` is a test-time variable only (point the suite at a deployed preview); the app itself
reads no environment variables.

## Layout
- `src/app/` routes (`layout.tsx`, `page.tsx`, `globals.css`)
- `tests/` Vitest + React Testing Library (`tests/**/*.test.{ts,tsx}`, jsdom, setup in `tests/setup.ts`)
- `e2e/` Playwright specs (project `chromium`)
