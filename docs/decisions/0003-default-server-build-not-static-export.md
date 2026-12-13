---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed # accepted at Gate 2 by the owner
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261213-0311-a-one-page-app-that/research.md` (O7, Risk 6)
informed: owner (ci.yml preview job), implementer of `docs/tasks/km-mi-converter`
---

# Build with Next.js's default server output, not `output: 'export'`

## Context and Problem Statement

The converter is a single pre-rendered client component and uses nothing a static export forbids, so
`output: 'export'` would be viable and would make `ci.yml`'s preview upload (`netlify deploy --dir`) a
legitimate static-folder deploy. The default server build matches the CLAUDE.md template and Netlify's
Next.js adapter path but leaves the preview job's `.next` upload unsupported (it is already marked
`UNVERIFIED` and gated off). Which build output does the bootstrap commit to?

## Decision Drivers

* Keep the door open for server actions, route handlers and the template's server-side authorization
  rule in later features.
* Do not change `ci.yml` in a feature task (scope rule in CLAUDE.md; the preview job is the owner's).
* Match the host's documented path (Netlify applies its Next.js adapter at build time).

## Considered Options

* A. Default server build (`next build` → `.next`), empty `next.config.ts`.
* B. Static export (`output: 'export'` → `out/`), and change `ci.yml`'s artifact path to `out`.

## Decision Outcome

Chosen option: "A. Default server build", because this is the first feature of a product whose template
assumes server rendering, a static export would foreclose server features and force a `ci.yml` change
outside this task, and the preview job's unsupported upload is gated off and already flagged for the
owner.

### Consequences

* Good, because the app stays on Netlify's documented adapter path and later server features need no
  migration.
* Good, because the feature touches no CI file.
* Bad, because `preview-deploy` (uploading `.next` with `netlify deploy --dir=site`) remains unverified and
  will not work as written for a server build; it stays off until the owner adapts it (M4).
* Follow-up: owner adapts the preview job when enabling `DEVOS_E2E_PREVIEW` (e.g. `netlify build` in the
  build job, or revisit option B then).

### Confirmation

`next.config.ts` contains no `output` key (reviewer check); `pnpm build` produces `.next` and
`pnpm test:e2e --grep @smoke` runs against `pnpm start` (AC-10).

## Pros and Cons of the Options

### A. Default server build

* Good, because it is the template's and the host's assumed path.
* Neutral, because the page is still prerendered to static HTML at build time.
* Bad, because the existing preview upload is not valid for it.

### B. Static export

* Good, because `out/` is a plain folder any host serves; the preview job becomes trivially correct.
* Bad, because it forbids server actions, route handlers reading requests, proxy, ISR and image
  optimisation; and requires editing `ci.yml`. Rejected because it is a product-wide constraint taken
  for a one-page convenience.

## More Information

* Revisit if: the product stays purely client-side after the next two features, or the owner decides the
  preview job should deploy static folders only.
* Learn more: Next.js static export limitations; Netlify Next.js adapter (OpenNext) · sources checked:
  nextjs.org static-exports guide, Netlify Next.js framework guide and CLI guide (via the research notes,
  2026-12-13).
