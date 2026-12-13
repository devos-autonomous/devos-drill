---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: proposed
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: architect review round 1 (designgate-1, "clean-checkout typecheck"); `.github/workflows/ci.yml` lines 37–41
informed: implementer of task 001, owner (shared CI)
---

# Generate Next.js ambient types inside `pnpm typecheck` and git-ignore `next-env.d.ts`

## Context and Problem Statement

`ci / verify` runs `pnpm typecheck` (`tsc --noEmit`) **before** `pnpm build` on a clean checkout (`ci.yml:38-41`),
and this feature may not edit `ci.yml`. In Next.js 16, `next-env.d.ts` contains a triple-slash reference to
`.next/types/routes.d.ts`, which only `next dev`, `next build` or `next typegen` write, and whose content differs
between dev and build. Whatever we do with `next-env.d.ts`, `tsc` on a fresh runner must see consistent Next
ambient types (`next`, `next/image-types/global`, the route types) without a `.next/` directory existing yet.
(Design doc `docs/design/km-mile-converter.md`, Task 001; AC-13 requires `ci / verify` green on Node 22.)

## Decision Drivers

* AC-13: the exact CI command sequence must exit 0 on a clean checkout; "works on my machine" is not enough.
* No edit to the shared workflows from a feature branch (CLAUDE.md scope rule).
* No file in git whose content changes every time someone runs `next dev` vs `next build` (noisy diffs).
* `tsc` must still see Next's ambient types, so a page importing CSS or a typed route keeps type-checking.

## Considered Options

* A. Git-ignore `next-env.d.ts`; `typecheck` = `next typegen && tsc --noEmit`; `tsconfig.json` keeps the
  `create-next-app` `include` (`next-env.d.ts`, `.next/types/**/*.ts`) and does not exclude `.next`.
* B. Commit `next-env.d.ts` as generated and run plain `tsc --noEmit`.
* C. Ask the owner to reorder `ci.yml` so `pnpm build` runs before `pnpm typecheck`.
* D. `typecheck` = `next build` (Next type-checks during build), skipping a separate `tsc`.

## Decision Outcome

Chosen option: "A. ignore `next-env.d.ts`, generate types in `typecheck`", because it makes the CI sequence
self-sufficient on a clean runner, keeps a generated file out of git, changes nothing shared, and still gives `tsc`
the full set of Next ambient types. The cost accepted is a few extra seconds per `typecheck` and a dependency on the
`next typegen` sub-command, which the implementer confirms in the Next.js 16 CLI documentation before relying on it.

**Fallback if `next typegen` is not available in the installed Next.js 16.x**: keep `next-env.d.ts` ignored, commit
`src/types/next.d.ts` containing only `/// <reference types="next" />` and
`/// <reference types="next/image-types/global" />` (no `.next/types` reference), and set `typecheck` to
`tsc --noEmit`. This loses typed-route checking, which this one-route app does not use.

### Consequences

* Good, because `git clean -xfd && pnpm install --frozen-lockfile && pnpm typecheck` passes with no `.next/`, i.e.
  exactly what `ci / verify` does.
* Good, because the dev/build variants of `next-env.d.ts` never show up as a diff.
* Bad, because `typecheck` is no longer a pure `tsc` invocation; accepted, the command is still one line and is
  documented in the README.
* Bad, because a developer who deletes `.next/` and runs `tsc` directly (not `pnpm typecheck`) sees a missing-file
  error; accepted, `pnpm typecheck` is the documented command.
* Follow-up: none. If the owner later reorders `ci.yml` (option C), `typecheck` can be simplified back to
  `tsc --noEmit` in a one-line change.

### Confirmation

* Task-001 check 1 (design doc): the implementer runs the clean-checkout sequence locally and records the result in
  the task file.
* `ci / verify` on the task-001 PR is green with `pnpm typecheck` running before `pnpm build`.
* Reviewer checklist: `.gitignore` contains `next-env.d.ts`; `package.json` `typecheck` is
  `next typegen && tsc --noEmit` (or the documented fallback); `tsconfig.json` does not exclude `.next`.

## Pros and Cons of the Options

### A. Ignore `next-env.d.ts`, `next typegen && tsc --noEmit`

* Good, because self-sufficient on a clean checkout; nothing generated is committed; full ambient types.
* Neutral, because it adds seconds to `typecheck` and relies on a Next sub-command (verified by the implementer).
* Bad, because the script is slightly less obvious than plain `tsc`.

### B. Commit `next-env.d.ts`

* Good, because it is what older Next.js tutorials show and needs no extra command.
* Bad, because the committed file references `.next/types/routes.d.ts`, which does not exist on a clean runner, so
  `tsc` fails in `ci / verify` before `pnpm build` runs; and its content flips between dev and build, producing
  spurious diffs. Rejected because it fails AC-13 as the CI sequence is written.

### C. Reorder `ci.yml` (build before typecheck)

* Good, because `next build` would generate the types and plain `tsc` would then work.
* Bad, because it edits the shared workflow from a feature branch (forbidden here), hides type errors behind a
  slower build step, and still leaves `next-env.d.ts` to be either committed (B's problem) or ignored (then `tsc`
  without `next typegen` lacks types locally). Rejected as out of scope; noted as a possible owner follow-up.

### D. `typecheck` = `next build`

* Good, because one tool does both.
* Bad, because it doubles the ~30 s build in CI, does not type-check `tests/` and `e2e/`, and makes the
  `typecheck` script misleading. Rejected.

## More Information

* Revisit if: Next.js changes how `next-env.d.ts` or `.next/types` are produced, or the owner reorders `ci.yml`.
* Learn more: Next.js "TypeScript" guide (statically typed links, `next typegen`), TypeScript `include`/`exclude`
  semantics for triple-slash references · sources to confirm at implementation (2026-12-13, not yet verified by this
  stage): nextjs.org `docs/app/api-reference/cli/next` (`typegen`), nextjs.org `docs/app/api-reference/config/typescript`.
