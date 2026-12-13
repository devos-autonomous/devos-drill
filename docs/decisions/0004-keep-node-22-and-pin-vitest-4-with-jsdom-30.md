---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261213-0646-a-one-page-app-that/research.md` (Option F, Node LTS finding)
informed: implementer of task 001, owner (shared infrastructure)
---

# Keep Node 22 and pin Vitest 4 with jsdom 30 for the first application skeleton

## Context and Problem Statement

`.nvmrc` is `22` and every workflow (`ci.yml`, `deploy.yml`, `auto-dev.yml`) reads it via `node-version-file`. The
first feature bootstraps the test toolchain. The Next.js Vitest guide recommends Vitest 5 + jsdom 31, which need Node
≥ 24.15 per that guide (Vitest 5's own floor is 22.12). Node 22 is Maintenance LTS until 2027-04-30; Node 24 is Active
LTS. Do we bump the shared Node version for this feature, or pin the test runner to versions that run on Node 22?
(PRD `docs/prd/km-mile-converter.md`, Constraints and Non-goals; AC-13 requires green CI "on Node 22".)

## Decision Drivers

* `CLAUDE.md` forbids scope creep: the task is a converter, not an infrastructure upgrade.
* `.nvmrc` is shared by production deploy and the autonomous pipeline; changing it touches every workflow run.
* Vitest 4 and jsdom 30 are current-minus-one majors, still maintained, and fully adequate for RTL on a one-page app.
* Node 22 has 16 months of LTS left; nothing in this feature needs a Node 24 API.

## Considered Options

* A. Keep `.nvmrc` = `22`; pin `vitest@^4`, `@vitest/coverage-v8@^4`, `jsdom@^30`, `@types/node@22`;
  `engines.node = "22.x"`.
* B. Bump `.nvmrc` to `24`, use Vitest 5 + jsdom 31 per the current Next.js guide, document the change in README and
  runbook.
* C. Keep Node 22 and use `happy-dom` instead of jsdom to avoid the jsdom Node floor.

## Decision Outcome

Chosen option: "A. keep Node 22, pin Vitest 4 / jsdom 30", because it meets AC-13 as written, changes no shared
infrastructure, and the PRD explicitly keeps `.nvmrc` unchanged. The cost accepted is being one major behind on the
test runner and an explicit upgrade later (a one-line `.nvmrc` change plus dependency bumps, with its own ADR
superseding this one).

### Consequences

* Good, because no workflow, deploy or runbook change is needed; the feature stays inside its 400-line budget.
* Good, because the test stack is pinned explicitly (`^4`, `^30`), so a future `pnpm up` cannot silently pull a
  Node-24-only major.
* Bad, because Vitest 5 features and the newest jsdom fixes are not available; accepted for a converter page.
* Bad, because the upgrade is deferred, and Node 22 reaches end-of-life on 2027-04-30; accepted, with the revisit
  condition below.
* Follow-up: owner opens an issue "Upgrade to Node 24 + Vitest 5" to be scheduled before 2027-Q1; that change
  supersedes this ADR.

### Confirmation

* `package.json` `engines.node` is `22.x`; `vitest`, `@vitest/coverage-v8` are `^4.x`; `jsdom` is `^30.x`;
  `@types/node` is `22.x` (reviewer checklist for task 001).
* `ci / verify` runs `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test -- --coverage &&
  pnpm build` on `node-version-file: .nvmrc` and is green (AC-13).

## Pros and Cons of the Options

### A. Keep Node 22, pin Vitest 4 / jsdom 30

* Good, because zero infrastructure change and matches the PRD constraint.
* Neutral, because one major behind on the test runner.
* Bad, because an upgrade is owed within ~16 months.

### B. Bump to Node 24, Vitest 5 / jsdom 31

* Good, because Active LTS and the versions the Next.js guide shows today.
* Bad, because it changes shared infrastructure used by production deploys inside a feature PR, contradicts the
  PRD's "Node version unchanged", and requires README/runbook edits unrelated to the converter. Rejected as scope
  creep for this feature; it is the natural next infrastructure task.

### C. Node 22 + happy-dom

* Good, because happy-dom is lighter and fast.
* Bad, because RTL + jest-dom are documented and most-tested against jsdom, and the Next.js guide uses jsdom;
  swapping the DOM implementation adds risk with no benefit here. Rejected.

## More Information

* Revisit if: Node 22 approaches end-of-life (2027-04-30), a dependency needs Node ≥ 24, or the project adopts a
  feature that benefits from Vitest 5; then bump `.nvmrc` and dependencies in one PR with a superseding ADR.
* Learn more: Node.js release schedule; Vitest 5 and jsdom 31 engine requirements · sources checked (2026-12-13, via
  research stage): nodejs.org/en/about/previous-releases, vitest.dev/blog/vitest-5, nextjs.org
  `guides/testing/vitest`.
