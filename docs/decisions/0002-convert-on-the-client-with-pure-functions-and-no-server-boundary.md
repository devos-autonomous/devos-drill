---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261213-0646-a-one-page-app-that/research.md` (Option B)
informed: implementer of task 002, security-auditor
---

# Convert on the client with pure functions and no server boundary

## Context and Problem Statement

`CLAUDE.md` says "validate every boundary with Zod" and "authorization is checked server-side on every route, server
action and query". The converter's only computation is `value × 1.609344` or `value ÷ 1.609344`. Should the
conversion go through a Server Action or route handler, so the project exercises a real server boundary from day one,
or stay entirely in the browser? (PRD `docs/prd/km-mile-converter.md`, AC-2, AC-12.)

## Decision Drivers

* No user data and no privileged operation exist, so there is nothing to authorize or protect.
* Live update while typing (AC-3 to AC-5) with no loading state.
* Testability: unit tests on pure functions, RTL tests on the component, one Playwright smoke test.
* Diff size (≤ 400 lines per PR) and no new infrastructure.
* Privacy stance stated in the PRD: no network request, cookie or storage beyond the page itself (AC-12).

## Considered Options

* A. Pure functions in `src/lib/convert.ts` called from a `'use client'` `Converter` component; `page.tsx` stays a
  Server Component; no server action, no API route.
* B. A Server Action performs the conversion (form submit or `useActionState`).
* C. A route handler `src/app/api/convert` called with `fetch` from the client.

## Decision Outcome

Chosen option: "A. client-only pure functions", because the arithmetic needs no server, no secret and no
authorization; a server round-trip would add latency, a pending state and harder tests while protecting nothing.
The Zod-at-boundary rule is still honoured at the only boundary that exists (the typed string, ADR 0001). The
"authorization on every route" rule is satisfied vacuously and the PRD says so explicitly in AC-12, so the security
review marks authz and PII "not applicable" instead of inventing a check.

### Consequences

* Good, because the page is fully static (SSG), served from the CDN with zero origin compute.
* Good, because `convert.ts` has no React or DOM imports and is tested exactly against AC-2 in Node.
* Good, because AC-12 can be asserted mechanically: no `'use server'` module, no `src/app/api/`, no non-asset request.
* Bad, because the project still has no example of a real server boundary; accepted, a later feature with data will
  add one with its own ADR.
* Bad, because with JavaScript disabled the fields render but do not convert; accepted for a client-side tool.
* Follow-up: none.

### Confirmation

* `tests/repo.test.ts` walks `src/` and fails on any file whose first statement is `'use server'` or on the existence
  of `src/app/api/`.
* Playwright test records `page.on('request')` while typing and asserts only same-origin document/`_next` assets;
  asserts `context.cookies()` is empty and `localStorage.length === 0`.
* `pnpm build` output lists `/` as a static route.

## Pros and Cons of the Options

### A. Client-only pure functions

* Good, because simplest, fastest, fully testable at three levels; no infra; no PII surface.
* Neutral, because the component carries the Zod schema into the client bundle.
* Bad, because no JS → no conversion.

### B. Server Action

* Good, because it exercises Zod and the server boundary pattern.
* Bad, because every keystroke (or a debounce) becomes a network call for arithmetic; needs a pending state; RTL
  tests must mock the action; AC-12's "no network request" would be violated. Rejected because nothing is gained.

### C. Route handler + `fetch`

* Good, because other clients could reuse it.
* Bad, because same costs as B plus CORS/error handling, and the PRD has no other client. Rejected for the same
  reason; the Scaling path in the design doc records how to add it later if a client appears.

## More Information

* Revisit if: a PRD introduces per-user data, rate-limited or paid computation, or a non-browser client that needs the
  conversion; then add a route handler that reuses `src/lib/convert.ts` and its schema.
* Learn more: Next.js server/client boundary (`'use client'` directive), static rendering in the App Router ·
  sources checked (2026-12-13, via research stage): nextjs.org `directives/use-client`,
  `guides/server-and-client-boundary`.
