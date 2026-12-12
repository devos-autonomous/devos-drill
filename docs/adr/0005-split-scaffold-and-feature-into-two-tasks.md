---
status: proposed
date: 2026-12-12
decision-makers: Caleb (+ AI: Claude Fable 5.1, auto-dev ad-20261212-1940)
consulted: docs/auto-dev/ad-20261212-1940-a-one-page-app-that/research.md (Risks: diff size, O5)
informed: orchestrator; implementers of tasks 001 and 002
---

# Deliver the verify pipeline (task 001) and the converter (task 002) as two PRs

## Context

The repository is the Dev OS template with no `package.json`, `src/` or test tooling. The first
feature therefore has to bootstrap Next.js 16, TypeScript, ESLint flat config, Vitest + coverage,
Testing Library and Playwright *and* add the converter with unit, component and e2e tests.
`ci / size` fails a PR above 400 changed lines (lockfiles excluded) unless it carries
`large-pr-approved`; `ci / changelog` demands a CHANGELOG entry for code PRs unless `skip-changelog`.
Research estimates the combined diff well over 400 lines.

## Options

1. **Two tasks, one PR each: 001 scaffold + verify pipeline (AC-14, `skip-changelog`, placeholder page, no converter); 002 converter + all tests + CHANGELOG + learning note (AC-1…AC-13).**
   Each PR stays reviewable and under the limit; 001 proves `ci / verify` green on a placeholder before
   feature code lands; 002's diff is pure feature. Cost: two review cycles; 002 depends on 001 being
   merged.
2. **One PR labelled `large-pr-approved`.** Fastest. Rejected: a 600–900-line first PR mixes tooling
   choices with feature logic, so a red CI cannot be attributed, and the label bypasses a guard meant
   for rare cases.
3. **Three tasks (scaffold / logic + unit tests / UI + component + e2e tests).** Smallest PRs.
   Rejected: the pure logic alone is not a user-visible increment, and the e2e config would ship in a
   PR with no page to test; adds a third review cycle for ~150 lines.

## Decision

Option 1. `acceptance.json` already assigns AC-14 to task `001` and AC-1…AC-13 to task `002`.
Task 001 includes `playwright.config.ts` and the `test:e2e` script (AC-13 lists them as givens) plus
one trivial Vitest test so `vitest run --coverage` exits 0; task 002 adds `src/lib/convert.ts`,
`src/components/converter.tsx`, the real `page.tsx`, `tests/lib`, `tests/components`, `e2e/smoke.spec.ts`,
the CHANGELOG entry and the learning note.

## Consequences

- Good: both PRs pass `ci / size` without labels; task 001's PR is a reusable "green pipeline"
  checkpoint; task 002's review focuses on the acceptance contract.
- Bad: task 002 is blocked until 001 merges to `develop`; a tooling fix discovered in 002 needs a
  follow-up to 001's files inside 002's budget.
- Confirmation: `ci / size` on each PR; `ci / changelog` green via `skip-changelog` on 001 and an
  `## [Unreleased]` entry on 002.
- Revisit if: a future feature on this repo again needs tooling plus code (apply the same split), or
  the size limit changes.
