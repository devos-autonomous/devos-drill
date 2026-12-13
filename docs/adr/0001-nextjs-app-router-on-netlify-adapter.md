---
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: claude-fable-5-1, auto-dev run ad-20261213-0129-a-one-page-app-that)
---

# Build the converter as a Next.js 16 App Router app deployed through the Netlify Next.js adapter

## Context

The repository is an empty Dev OS template, but its CI and release contract already exists and is out of
scope to change: `ci.yml` runs `pnpm typecheck/lint/test -- --coverage/build` on Node 22 and uploads
`.next` as the preview artifact; `deploy.yml` runs `netlify-cli deploy --build --prod` and a Playwright
`@smoke` run against `BASE_URL`. `CLAUDE.md` names Next.js App Router + TypeScript strict as the
template stack. The feature itself (PRD `docs/prd/km-mile-converter.md`) is one client-side page with no
server-side needs at all, which makes a lighter stack tempting. Design: `docs/design/km-mile-converter.md`.

## Options

1. **Next.js 16 App Router, default output, Netlify OpenNext adapter auto-detected at build.**
   Matches `ci.yml` (`.next`), `deploy.yml` (`--build`), `CLAUDE.md` and the `/dev:*` skills. Largest
   dependency footprint; the adapter is a server runtime the app does not use (the page prerenders to
   static HTML, so no function runs per request).
2. **Next.js 16 with `output: 'export'`** (static `out/`). No server runtime or adapter security surface.
   Requires `ci.yml` to upload `out/` instead of `.next` and Netlify's publish dir / plugin-skip variable
   to change — workflow edits the PRD lists as a non-goal; also requires disabling Cache Components.
3. **Vite + React SPA.** Smallest footprint, Vitest native. Contradicts the template stack, the `.next`
   artifact path, Netlify framework detection and the skills; needs CI edits and an owner-level stack
   decision.

## Decision

Option 1. The deciding driver is "satisfy the fixed CI/deploy contract with zero workflow changes"; the
unused server runtime is accepted because the page is prerendered and the adapter is maintained and
auto-patched by Netlify (do not pin `@netlify/plugin-nextjs`; keep Next ≥ 16.4.5 per the Nov-2026
advisory). Static export (option 2) is the natural next step if the owner later changes `ci.yml`; nothing
in the app blocks it because it uses no server features.

## Consequences

- Good: `pnpm build` emits `.next`, `netlify deploy --build --prod` works unmodified, previews reuse the
  same artifact; every documented guide (Vitest, ESLint flat config, Playwright) targets this setup.
- Good: `/dev:*` skills and the CLAUDE.md conventions (Zod at boundaries, App Router layout) apply as is.
- Bad: bootstrap diff (configs + lockfile) exceeds the 400-line gate → task 001 is labeled
  `large-pr-approved`; dependency surface (Next, React, ESLint config, adapter) is larger than the feature
  warrants.
- Bad: `next lint` is gone in Next 16, so `pnpm lint` must be `eslint .` with a flat config the scaffold
  task writes by hand.
- Confirmation: `ci / verify` green on task 001 without any change under `.github/workflows/`; `pnpm build`
  output lists `/` as a static (`○`) route.
- Revisit if: the owner decides to drop the Netlify adapter (then option 2 in a PR that also edits `ci.yml`),
  or a second product needs a different framework.
