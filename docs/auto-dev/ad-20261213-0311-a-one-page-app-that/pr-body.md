## Task
`docs/tasks/001-km-mi-converter.md` (sub-tasks T-1..T-3 in `docs/tasks/km-mi-converter/dag.json`) · Spec: `docs/prd/km-mi-converter.md` · Acceptance: `docs/tasks/km-mi-converter/acceptance.json`

## What & why
- A one-page app at `/` that converts kilometres to miles and back as you type, so visitors get an exact conversion (factor 1.609344) with no submit step.
- Input is validated by a Zod schema on the raw string in `src/lib/convert.ts`: plain dot decimals only, no negatives, at most 1e15. Errors show only on the field being edited and are linked with `aria-invalid`/`aria-describedby` (ADR-0002).
- Output is en-US with no grouping, so a derived value can be edited and parsed again (AC-11).
- Bootstrap toolchain: Next.js 16, TS strict, ESLint, Vitest + RTL, Playwright (ADR-0003).

## Acceptance → tests
| AC | Test | Result |
|---|---|---|
| AC-1 | `e2e/converter.spec.ts › AC-1 km → mi` | not run (e2e=skip) |
| AC-2 | `e2e/converter.spec.ts › AC-2 mi → km` | not run (e2e=skip) |
| AC-3 | `tests/convert.test.ts › convert (pure module) › AC-3 exact factor and round-trip` | pass |
| AC-4 | `e2e/converter.spec.ts › AC-4 empty input clears, no error` | not run (e2e=skip) |
| AC-5 | `e2e/converter.spec.ts › AC-5 non-numeric input is rejected` | not run (e2e=skip) |
| AC-6 | `e2e/converter.spec.ts › AC-6 negative distance is rejected` | not run (e2e=skip) |
| AC-7 | `e2e/converter.spec.ts › AC-7 overflow is rejected at a fixed boundary` | not run (e2e=skip) |
| AC-8 | `tests/convert.test.ts › convert (pure module) › AC-8 accepted decimal forms` | pass |
| AC-9 | `e2e/converter.spec.ts › AC-9 accessible inputs` | not run (e2e=skip) |
| AC-10 | `e2e/smoke.spec.ts › AC-10 @smoke converter loads, converts km → mi and rejects invalid input` | not run (e2e=skip) |
| AC-11 | `e2e/converter.spec.ts › AC-11 locale-independent, re-parseable output › AC-11 derived value is locale-independent and re-parseable` | not run (e2e=skip) |
| AC-12 | `e2e/converter.spec.ts › AC-12 switching fields clears the other field's error` | not run (e2e=skip) |

The jsdom component tests in `tests/converter.test.tsx` cover the same behavior for AC-1, 2, 6, 7, 9, 11 and 12, and they pass. To close the e2e ACs, run this locally (design § "AC-10 evidence"): `pnpm exec playwright install chromium && pnpm build && pnpm test:e2e`.

## Verify output
```
VERIFY_RESULT: pass tests=pass lint=pass types=pass build=pass e2e=skip
```

## Docs (definition of done)
- [x] `CHANGELOG.md` entry under `## [Unreleased]` → `### Added`
- [x] ADRs: `0002-validate-raw-string-with-zod-fixed-number-policy.md` and `0003-default-server-build-not-static-export.md` (accepted at Gate 2). 0001 and 0004 were withdrawn.
- [x] Learning note `docs/learning/2026-12-13-linked-inputs-single-source-state.md` plus a line in `INDEX.md`
- [x] README, `docs/architecture.md` and `docs/runbook.md` updated (T-1/T-3)

## Screenshots / trace
n/a: e2e=skip, because Chromium cannot be downloaded in the agent environment. AC-10 evidence follows design § "AC-10 evidence": the owner runs it locally and attaches the output or a trace.

## Size
3269 changed lines by the `ci / size` formula against `develop` (1855 without the `docs/auto-dev/` run records; src 179, tests 170, e2e 184, the rest planning docs). This is over the 400-line cap. The PRD and design already chose how to handle that: label it `large-pr-approved` rather than split. **Needs the owner to apply `large-pr-approved`; agent stages cannot set labels.** `ci / size` reads labels from the triggering event payload and a re-run reuses that payload, so `gh run rerun` will not see the label: after labeling, push a commit or close and reopen the PR to emit a fresh `pull_request` event. Breakdown: `docs/tasks/001-km-mi-converter.md` § Size estimate.

## Risk & rollback
Low risk: a new static page with no data, auth or env vars. Breakage would show as `/` failing to render or a wrong conversion; the unit, component and e2e tests catch both. To roll back, revert the merge commit on `develop`.

## Agent run
Auto-dev run `ad-20261213-0311-a-one-page-app-that`. Log and state: `docs/auto-dev/ad-20261213-0311-a-one-page-app-that/`. Review rounds 1–3: security PASS. The only code-review finding is diff-size, which the owner's label resolves.

Opened by the auto-dev orchestrator against `develop`. It merges this PR into `develop` only when every check is green and the independent review approved (ADR-009); `main` and production stay Caleb's.
