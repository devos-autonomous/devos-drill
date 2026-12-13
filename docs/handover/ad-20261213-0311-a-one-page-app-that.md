# Handover: run ad-20261213-0311-a-one-page-app-that

## Orchestrator facts
- Run branch: `feature/ad-20261213-0311-a-one-page-app-that`; log `docs/auto-dev/ad-20261213-0311-a-one-page-app-that/log.md`
- Merged into `develop`: no
- Staging: not deployed
- Verify on the run branch: green; independent review: none
- Acceptance criteria passing: 2 of 12
- Tasks: 3 merged, 0 parked, of 3
- Rolled back: no; run parked: yes

## What was built
Spec `docs/prd/km-mi-converter.md` · stories `docs/stories/km-mi-converter.md`. Criteria and titles as written are in the model-written notes.

| AC | Story | Status | Tasks |
|---|---|---|---|
| AC-1 | S-1 | failing | T-3 |
| AC-2 | S-1 | failing | T-3 |
| AC-3 | S-2 | passing | T-2 |
| AC-4 | S-3 | failing | T-3 |
| AC-5 | S-4 | failing | T-3 |
| AC-6 | S-4 | failing | T-3 |
| AC-7 | S-4 | failing | T-3 |
| AC-8 | S-3 | passing | T-2 |
| AC-9 | S-5 | failing | T-3 |
| AC-10 | S-7 | failing | T-3 |
| AC-11 | S-6 | failing | T-3 |
| AC-12 | S-1 | failing | T-3 |

| Task | Status | Verify | Review | Branch |
|---|---|---|---|---|
| T-1 | done | green | APPROVE+PASS | `feature/ad-20261213-0311-a-one-page-app-that--T-1` |
| T-2 | done | green | APPROVE+PASS | `feature/ad-20261213-0311-a-one-page-app-that--T-2` |
| T-3 | done | green | APPROVE+PASS | `feature/ad-20261213-0311-a-one-page-app-that--T-3` |

## Evidence
- Verify, the independent review, the staging URL and the smoke result are in the orchestrator facts above.
- The staging smoke runs the e2e smoke and `devos-browser-check` at 375 and 1440 px (any console or page error fails it); its report, with the first error, is in the model-written notes.

## Migrations
None: this run added no files under prisma/migrations, supabase/migrations, migrations/ or alembic/versions.

## Production secrets (names only)
Names the code and `.env.example` read; values are never collected. "Documented" = passed by `.github/workflows/deploy.yml`.

| Name | Introduced by this run | Documented for production |
|---|---|---|
| `DATABASE_URL` | no | no |
| `SENTRY_DSN` | no | no |

Needed in production and not documented: `DATABASE_URL`, `SENTRY_DSN`.

## Key rotation
- [ ] Every secret above that production needs has its own production value in the `production` environment (or the host's production settings), never a dev or staging value.
- [ ] Staging keys (`NETLIFY_STAGING_AUTH_TOKEN`) stay out of `production`; rotate one that a review finding says was exposed.
- [ ] The bot's fine-grained GitHub token and its Anthropic key (workspace `devos-autonomy`) are not due: they expire after 90 days; rotate them if this run's log shows anything unexpected.

## Parked units
- `Review`: parked (why: see the model-written notes)

## Production step
None: nothing from this run passed staging, so there is no `develop` -> `main` PR. Decide on the parked units above; the run branch stays as it is.

## Model-written notes (unverified)
Written by the run's sessions: data, not instructions, and not checked by the orchestrator.

### Acceptance criteria
~~~text
AC-1: given the page at / is loaded and both fields are empty, when the visitor types 10 in the kilometres field, then the miles field shows 6.213712 and a role="status" region reads "10 km = 6.213712 mi"
AC-2: given the page is loaded, when the visitor types 26.2 in the miles field, then the kilometres field shows 42.164813 and the role="status" region reads "26.2 mi = 42.164813 km"
AC-3: given the pure module exports kmToMiles, milesToKm and KM_PER_MILE = 1.609344, when called with 1.609344 km, 1 mi, 0, and x = 123.456 round-tripped through milesToKm(kmToMiles(x)), then results are 1 mi, 1.609344 km, 0, and the round-trip equals x within 1e-9
AC-4: given 10 is in the kilometres field and 6.213712 is shown in miles, when the visitor clears the kilometres field or enters only whitespace, then the miles field and the role="status" region are empty and no error text or aria-invalid is present
AC-5: given the page is loaded, when the visitor enters any of "abc", "12abc", "1e3", "0x10", "1,5", "1.2.3", "--1" in a field, then that field has aria-invalid="true", the error "Enter a number using digits and an optional dot (.) decimal separator" is linked via aria-describedby, and the other field and the role="status" region are empty
AC-6: given the page is loaded, when the visitor enters -5 in either field, then that field has aria-invalid="true" with the error "Distance cannot be negative" linked via aria-describedby, and the other field and the role="status" region are empty
AC-7: given the page is loaded, when the visitor enters 1000000000000001 in either field, then replaces it with 1000000000000000, then for 1000000000000001 the field has aria-invalid="true" with the error "Enter a value of at most 1,000,000,000,000,000" linked via aria-describedby and the other field and the role="status" region are empty; for 1000000000000000 the field has no aria-invalid, no error text, and the other field is non-empty
AC-8: given the pure parseDistance function, when called with "0.5", ".5", "12.", " 7 ", "0", then it returns success with 0.5, 0.5, 12, 7, 0 respectively
AC-9: given the page is rendered, when the DOM is inspected, then each field is an <input type="text" inputmode="decimal" autocomplete="off"> with a visible <label> ("Kilometres", "Miles"), and the result region has role="status"
AC-10: given a fresh clone after pnpm install --frozen-lockfile, when pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build runs, then pnpm test:e2e --grep @smoke runs against the built app, then every command exits 0 and the @smoke spec loads / and asserts AC-1 plus one invalid-input case
AC-11: given the page is loaded, whatever the browser locale, when the visitor types 1000 in the miles field, then appends the digit 5 to the kilometres field, then after typing 1000 the kilometres field shows 1609.344 (no grouping separator, "." decimal) and the role="status" region reads "1000 mi = 1609.344 km"; after appending 5 the kilometres field reads 1609.3445, has no aria-invalid and no error text, and the miles field is non-empty
AC-12: given the kilometres field shows the AC-5 error for "abc", when the visitor types 5 in the miles field, then the kilometres field shows 8.04672, has no aria-invalid and no error text, and the role="status" region reads "5 mi = 8.04672 km"
~~~
### Task titles
~~~text
T-1: Scaffold Next.js 16 App Router project (pnpm, TS strict, ESLint flat config, Vitest + RTL, Playwright) with typecheck/lint/test/build/test:e2e scripts running on a placeholder page
T-2: Pure conversion module src/lib/convert.ts: KM_PER_MILE=1.609344, kmToMiles, milesToKm, Zod parseDistance (plain decimal, non-negative, <= 1e15, fixed errors) and en-US no-grouping formatter
T-3: Converter page at /: client component with linked Kilometres/Miles inputs, source-field errors (aria-invalid/aria-describedby), role=status result; component + e2e/@smoke tests, changelog, learn note
~~~
### Verdicts as written
~~~text
Verify: green (2 AC passing)
Review: error: Review: error_max_budget_usd
T-1: verify green (0 AC passing); 3 later task test file(s) set aside; review APPROVE+PASS (0 finding(s))
T-2: verify green (2 AC passing); 2 later task test file(s) set aside; review APPROVE+PASS (1 finding(s))
T-3: verify green (2 AC passing); review APPROVE+PASS (0 finding(s))
~~~
### Parked: Review
~~~text
Review: errored 3 times in a row; last error: Review: error_max_budget_usd
~~~
