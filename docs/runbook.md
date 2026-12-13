# Runbook

## Environments
| Env | URL | Deploys from |
|---|---|---|
| Preview | per PR (`pr-<n>`) | automatic on PR |
| Production | <url> | `deploy.yml` (workflow_dispatch, owner only) |

## Release (Gate 4)
1. Merge the PR (Gate 3, owner).
2. `gh workflow run deploy.yml --ref main -f sha=<merge commit on main>`; watch with `gh run watch`.
3. The workflow checks the sha is on main and CI is green, runs migrations (below), deploys, smoke-tests and creates the Sentry release.

### One-time setup (owner)
- **Environment `production`** (Settings → Environments): deployment branches = *Selected branches*, rule `main` only. Put `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` and `SENTRY_AUTH_TOKEN` here as **environment secrets**, not repository secrets, so a workflow edited on any other branch cannot read them.
- `deploy.yml` also requires `github.ref == refs/heads/main` and that the person who triggered the run is the owner login written by `devos-init`. Change that login only through a reviewed PR.
- **Preview deploys** (`ci.yml` preview jobs, off until `DEVOS_E2E_PREVIEW=enabled`): `NETLIFY_PREVIEW_AUTH_TOKEN` and `NETLIFY_PREVIEW_SITE_ID` are repository secrets for a **separate preview site**, with a token that cannot reach the production site. They run in a job that never checks out PR code.
- Lock the production site's auto-publishing on the host.

## Rollback
`gh workflow run deploy.yml -f sha=<previous good sha>`. Migrations are forward-only: <how to roll back data changes>.

## Migrations
<Command run by deploy.yml before the deploy, e.g. `pnpm prisma migrate deploy`. Never from a laptop or an agent.>

## Environment variables
Every variable the app reads at build or run time is listed in `.env.example`. Secrets live in the
host and in GitHub Actions secrets. Test-time variables are exempt from `.env.example` and listed
only in the table below.
The app itself reads no environment variables. `BASE_URL` is a test-time variable read only by
`playwright.config.ts` (target a deployed preview; unset, Playwright runs `pnpm start` after a
`pnpm build`).

| Name | Where set | Used by |
|---|---|---|
| `BASE_URL` | local shell / CI (optional) | `playwright.config.ts` (test-time only; unset = local `pnpm start`) |

## Local checks
`pnpm install --frozen-lockfile`, then `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
E2E needs a one-time `pnpm exec playwright install chromium`, then `pnpm build && pnpm test:e2e`.
Node must be `>=22.12` (`engines` + `engine-strict` in `.npmrc`).

## Incidents
<Where alerts arrive (Sentry), who is paged, first checks.>
