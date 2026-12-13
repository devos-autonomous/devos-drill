# Architecture

One section per PRD that changed the design. Written by `/dev:design`; reviewed at Gate 2.

## Overview
Next.js 16 App Router app, default server build (ADR-0003), no backend, persistence or auth. One
route, `GET /`, prerendered at build time from `src/app/page.tsx` inside the root layout
`src/app/layout.tsx` (which imports the single stylesheet `src/app/globals.css`). As of the
scaffold (task T-1) the page is a placeholder heading; the converter lands in later tasks
(see `docs/design/km-mi-converter.md`).

Toolchain: pnpm, TypeScript strict (`noUncheckedIndexedAccess`, `@/*` → `src/*`), ESLint 9 flat
config (`eslint-config-next` core-web-vitals + typescript), Vitest (jsdom, React Testing Library,
jest-dom via `tests/setup.ts`, collects only `tests/**`), Playwright (`e2e/`, project `chromium`,
`BASE_URL` or a local `pnpm start`).

## Data model
<Tables/collections at field level: type, nullability, indexes, migrations on existing tables.>

## Contracts
<Routes and server actions: input/output Zod shapes, authorization rule, errors.>

## Decisions
See `docs/decisions/` (MADR, one file per decision; never edit an accepted one, supersede it).
