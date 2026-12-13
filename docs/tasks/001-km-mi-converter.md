# 001: Kilometre ⇄ mile converter at `/` (integration of the km-mi-converter run)

Issue: n/a (auto-dev run `ad-20261213-0311-a-one-page-app-that`, PR #11) · PRD: `docs/prd/km-mi-converter.md`

## Goal
Ship the one-page km ⇄ mi converter with input validation and tests: the three DAG tasks of
`docs/tasks/km-mi-converter/dag.json`, merged into one integration branch.

## Class
feature

## Acceptance IDs
- AC-1 … AC-12 (from `docs/tasks/km-mi-converter/acceptance.json`)

## Sub-tasks (`dag.json`)
| ID | Delivers | Closes |
|---|---|---|
| T-1 | Next.js 16 scaffold: pnpm, TS strict, ESLint, Vitest + RTL, Playwright, placeholder page | none (toolchain) |
| T-2 | `src/lib/convert.ts`: `KM_PER_MILE`, `kmToMiles`, `milesToKm`, Zod `parseDistance`, fixed formatter | AC-3, AC-8 |
| T-3 | `src/app/converter.tsx` at `/`, component tests, e2e + `@smoke` specs, changelog, learning note | AC-1, 2, 4, 5, 6, 7, 9, 10, 11, 12 |

## Test plan
| AC | Test file | Test name | Status |
|---|---|---|---|
| AC-1 | `e2e/converter.spec.ts` | `AC-1 km → mi` | failing (e2e not runnable here) |
| AC-2 | `e2e/converter.spec.ts` | `AC-2 mi → km` | failing (e2e not runnable here) |
| AC-3 | `tests/convert.test.ts` | `convert (pure module) > AC-3 exact factor and round-trip` | passing |
| AC-4 | `e2e/converter.spec.ts` | `AC-4 empty input clears, no error` | failing (e2e not runnable here) |
| AC-5 | `e2e/converter.spec.ts` | `AC-5 non-numeric input is rejected` | failing (e2e not runnable here) |
| AC-6 | `e2e/converter.spec.ts` | `AC-6 negative distance is rejected` | failing (e2e not runnable here) |
| AC-7 | `e2e/converter.spec.ts` | `AC-7 overflow is rejected at a fixed boundary` | failing (e2e not runnable here) |
| AC-8 | `tests/convert.test.ts` | `convert (pure module) > AC-8 accepted decimal forms` | passing |
| AC-9 | `e2e/converter.spec.ts` | `AC-9 accessible inputs` | failing (e2e not runnable here) |
| AC-10 | `e2e/smoke.spec.ts` | `AC-10 @smoke converter loads, converts km → mi and rejects invalid input` | failing (e2e not runnable here) |
| AC-11 | `e2e/converter.spec.ts` | `AC-11 locale-independent, re-parseable output > AC-11 derived value is locale-independent and re-parseable` | failing (e2e not runnable here) |
| AC-12 | `e2e/converter.spec.ts` | `AC-12 switching fields clears the other field's error` | failing (e2e not runnable here) |

"e2e not runnable here": `devos-verify` reports `e2e=skip` because Chromium cannot be
downloaded in the agent environment. The jsdom component tests in `tests/converter.test.tsx` cover
the same behavior and pass, but they are supporting evidence, not the contract tests. Per the
design's "AC-10 evidence" section, the e2e ACs close on a local
`pnpm exec playwright install chromium && pnpm build && pnpm test:e2e` run attached to the PR.

## Files likely touched
- T-1/T-2/T-3 `paths` in `docs/tasks/km-mi-converter/dag.json`

## Size estimate
Measured with the `ci / size` formula (`.github/workflows/ci.yml`) against `origin/develop` on
2026-12-13:

| Area | Changed lines |
|---|---|
| `src/` | 179 |
| `tests/` | 170 |
| `e2e/` | 184 |
| `docs/prd` + `docs/design` + `docs/stories` | 455 |
| `docs/decisions` + `docs/learning` | 380 |
| `docs/tasks` | 192 (before this file) |
| `docs/auto-dev/` (run records) | 1414 |
| **Total by the CI formula** | **3269** (1855 without `docs/auto-dev/`) |

This is over the 400-line cap. The decision on that was already made: PRD
`docs/prd/km-mi-converter.md` ("Diff > 400 lines is expected for the bootstrap: split … or label
`large-pr-approved`") and design `docs/design/km-mi-converter.md` (PR split table: "label it
`large-pr-approved` rather than split"). The run uses the label route because the planning docs
alone exceed 400 lines and the orchestrator opens one integration PR per run. Only the owner can
apply the label; agent stages have no GitHub token. `ci / size` reads labels from the
triggering event payload (`github.event.pull_request.labels`) and a re-run reuses that payload, so
`gh run rerun` cannot pick up a label added later. After labeling, produce a fresh `pull_request`
event: push any commit to the branch (synchronize), or (owner-only workflow edit) add
`types: [opened, synchronize, reopened, labeled]` to `on.pull_request` in `ci.yml`.

## Owner actions (agent stages cannot close these)
Review round 5 raised these. An agent can't close any of them from the build sandbox:
1. **E2E evidence (AC-1, AC-2, AC-4..AC-7, AC-9..AC-12).** The Chromium download fails in the
   sandbox (`playwright install chromium` errors). Run `pnpm exec playwright install chromium &&
   pnpm build && pnpm test:e2e` somewhere with network access, attach the result, then flip the
   statuses in `acceptance.json`. Alternatively, add a CI job that runs the e2e suite.
2. **`BASE_URL` in `.env.example` (DoD #6).** The harness blocks agent writes to `.env*`, so add
   `# BASE_URL=""` (optional, test-time, used by `playwright.config.ts`) and remove the test-time
   exemption from `docs/runbook.md` "Environment variables".
3. **Size.** Apply `large-pr-approved` to PR #11 (see "Size estimate"), then trigger a fresh `pull_request` event (push a commit, or close and reopen the PR); a job re-run will not see the label. Alternatives: (b) exempt orchestrator integration PRs' planning/run-record paths from the 400-line count in `ci.yml` and CLAUDE.md DoD 3; (c) split bootstrap into two runs (still > 400 per run unless combined with b). Splitting this branch was evaluated: contract tests (tests/ 170 + e2e/ 184) plus src/ 179 alone exceed 400 and may not be edited.

## Depends on
- none

## Out of scope
- See "Out of scope" in `docs/prd/km-mi-converter.md`.
