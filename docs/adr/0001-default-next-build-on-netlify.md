---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261212-2353-a-one-page-app-that/research.md` (O1, F2, F3, F4)
informed: implementer of `docs/tasks/km-miles-converter`
---

# Ship the converter as a default Next.js 16 App Router build on the Netlify adapter

## Context and Problem Statement

The repository is greenfield but its CI and deploy workflows are already wired for a Next.js project:
`ci.yml` uploads `.next` as the preview artifact and runs `pnpm typecheck|lint|test|build`, `deploy.yml` runs
`netlify-cli deploy --build --prod`. The converter (`docs/prd/km-miles-converter.md`) is a pure client page that
needs no server feature. Which rendering/hosting model should the first feature establish, given that workflow
files are owner-only (Gate 4) and the PRD forbids changing them?

## Decision Drivers

* Zero edits to `ci.yml` / `deploy.yml` (forbidden for this task; owner-only).
* Match `CLAUDE.md` layout (`src/app/` routes) and the pre-wired `.next` artifact.
* Keep later server features (route handlers, server actions) possible without a re-platform.
* Minimise unverified setup (research R3: the modern Netlify static-export recipe is unconfirmed).

## Considered Options

* A. Default `next build` (App Router) deployed through the Netlify Next.js adapter, publishing `.next`.
* B. Next.js with `output: 'export'`, publishing `out/` as a static site.
* C. Vite + React single-page app without Next.js.

## Decision Outcome

Chosen option: "A. Default `next build` on the Netlify adapter", because it is the only option that satisfies
the pre-wired CI and deploy workflows without editing them, and the page is still statically prerendered at
build time (no server code runs for `/`). The cost accepted is a serverless runtime bundle that this page does
not use.

### Consequences

* Good, because the task touches no workflow file and the owner's deploy gate works unchanged.
* Good, because `src/app/page.tsx` is prerendered; the visitor still gets static HTML plus a small client bundle.
* Good, because future server-side needs (an API reusing the Zod schema) need no migration.
* Bad, because the deploy artifact is larger than a pure static export would be.
* Follow-up: none for this task. R4 (Netlify "Node 24" note vs `.nvmrc` = 22) surfaces only at first deploy and
  is owner-handled.

### Confirmation

`pnpm build` succeeds in CI and `preview-build` uploads `.next`; `next.config.ts` contains no `output` key
(reviewer checklist item); `pnpm test:e2e -- --project=chromium --grep @smoke` passes against the preview URL.

## Pros and Cons of the Options

### A. Default `next build` on the Netlify adapter

* Good, because zero-config on Netlify adapter v5 (Next ≥ 13.5) and matches `.next` in `ci.yml`.
* Neutral, because the page is prerendered anyway; runtime behaviour is identical to a static site for `/`.
* Bad, because the deploy includes a server runtime the feature does not use.

### B. `output: 'export'`

* Good, because the smallest possible artifact and simplest mental model.
* Bad, because `ci.yml` uploads `.next`, not `out/`, and Netlify's publish directory / plugin skip would have to
  change — workflow edits the task may not make. Rejected because it requires owner-only workflow changes and
  rests on an unverified Netlify recipe (R3).

### C. Vite + React SPA

* Good, because the lightest tooling for a one-pager.
* Bad, because it contradicts the `.next` artifact, `netlify-cli deploy --build`, and the `src/app/` layout in
  `CLAUDE.md`. Rejected because the workflow rewrites would exceed the feature itself.

## More Information

* Revisit if: the owner changes `ci.yml`/`deploy.yml` to publish a static directory, or deploy size/cold-start
  becomes a measured problem — then B is a small `next.config.ts` change.
* Learn more: Next.js static exports vs. prerendering · sources checked (via search summaries, 2026-12-12):
  nextjs.org installation and static-exports guides, docs.netlify.com framework setup, opennext.js.org/netlify.
