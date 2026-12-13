# <Product name>

<One line: what the product does and for whom.>

## Stack
- <Framework and version, e.g. Next.js 16 (App Router), TypeScript strict>
- <Data: e.g. Prisma + Postgres>
- <Auth, payments, observability: e.g. Clerk, Sentry, PostHog>
- Package manager: pnpm (only pnpm; no npm/yarn lockfiles)
  `package.json` must set `packageManager` (`pnpm@<exact version>`): CI's pnpm setup reads the
  version from it and fails without it.
- Host: <Netlify | Vercel>; production publishes only through `deploy.yml` (Gate 4)

## Commands
| Purpose | Command |
|---|---|
| Install | `pnpm install --frozen-lockfile` |
| Dev server | `pnpm dev` |
| Verify (what CI runs) | `pnpm typecheck && pnpm lint && pnpm test && pnpm build` |
| Verify (agents) | `devos-verify` (prints `VERIFY_RESULT:`) |
| E2E smoke | `pnpm test:e2e --grep @smoke` |
| Local database | `<e.g. docker compose up -d db>` (local only; never point at production) |

## Layout
- `src/app/` routes and server actions
- `src/lib/` domain logic and services
- `src/data/` static data (never duplicate arrays across files)
- `tests/`, `e2e/` unit and Playwright tests
- `docs/prd/`, `docs/tasks/`, `docs/decisions/` (MADR ADRs), `docs/learning/` (notes + `INDEX.md`),
  `docs/architecture.md`, `docs/runbook.md`, `docs/metrics.md`, `CHANGELOG.md` (Keep a Changelog)

## Conventions
- Validate every boundary (request bodies, server actions, env, webhooks) with Zod.
- Authorization is checked server-side on every route, server action and query; never trust the client.
- TypeScript: no `any`; use `unknown` plus a type guard.
- Reuse before create: grep for an existing component, hook or helper first, and extend it.
- Library APIs: check Context7 or the official docs; never guess a signature.
- Conventional commits (`feat|fix|refactor|docs|test|ci|chore`) whose message explains WHY.
- One task per branch (`feature/NNN-slug`, `fix/NNN-slug`); one PR per task.

## Definition of done
1. Every acceptance item (`AC-n`) has a test that asserts it, and that test passes.
2. Verify is green locally (`devos-verify`) and in CI.
3. The diff is ≤ 400 changed lines (excluding lockfiles/generated), or labeled `large-pr-approved`.
4. The PR uses the template, links its task (`docs/tasks/NNN-*.md`, `Closes #n`) and carries both review verdicts.
5. UI changes include evidence: screenshots or a Playwright trace.
6. A new env var is in `.env.example` and in `docs/runbook.md`.
7. `CHANGELOG.md` has an entry under `## [Unreleased]` for a user-visible change (`ci / changelog`
   fails a code PR without one; label `skip-changelog` when nothing user-visible changed).
8. A significant or hard-to-reverse decision has an ADR in `docs/decisions/` (MADR, from `0000-template.md`).
9. A feature has a learning note (`/dev:learn-note`): `docs/learning/YYYY-MM-DD-<topic>.md` + a line in `INDEX.md`.
10. README and `docs/architecture.md` describe what changed in how the system runs or is built.

## Forbidden
- Pushing to `main`, force-pushing (except `--force-with-lease` on your own branch), `--no-verify`.
- Production deploys or migrations from a laptop or an agent (Gate 4 is `deploy.yml`, owner only).
- Reading or editing `.env*` files (except `.env.example`).
- Hand-editing lockfiles; adding a second package manager.
- Scope creep: changes the task file does not ask for.

## Sensitive data
<Describe what is sensitive, e.g. "children's records: names, schools, locations".>
No real personal data in prompts, fixtures, seeds, logs, screenshots or eval cases: synthetic only.
PII exposure in a diff is a CRITICAL security finding.
