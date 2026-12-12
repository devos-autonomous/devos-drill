# PRD: Kilometres ↔ miles converter (one page)

Class: feature · Owner: auto-dev `ad-20261212-1041-a-one-page-app-that` · Status: Draft
Research: `docs/auto-dev/ad-20261212-1041-a-one-page-app-that/research.md`

## Problem
People who read distances in one unit and think in the other (runners, drivers, travellers) have no in-house page to convert kilometres and miles that rejects bad input clearly instead of silently showing `NaN`, `0` or an exploded number. The repo is also an empty scaffold; this is its first shippable feature and proves the CI contract (`typecheck`, `lint`, `test --coverage`, `build`, `@smoke` e2e).

## Goals
- One page at `/` that converts km → mi and mi → km as the user types, using the exact factor 1 mi = 1.609344 km (NIST SP 811).
- Every malformed input yields a specific, accessible message; the app never shows `NaN`, `Infinity` or a stale result.
- Deterministic output formatting so unit, component and e2e tests assert exact strings.

## Non-goals
- No other units (nautical miles, US-survey miles, metres, feet), no history, no persistence, no server code, no auth, no analytics, no env vars.
- No locale-aware input: only `.` is a decimal separator; `,` and exponent notation are rejected.

## Users & stories
As a visitor, I want to type a distance and pick a direction so that I see the converted value immediately.
As a screen-reader user, I want errors and results announced so that I can use the page without sight.

### Design decisions (fixed for the acceptance below)
- One text input (`inputmode="decimal"`, accessible name "Distance"), one "Swap units" button that flips direction, one `<output>` (role `status`) showing the result. Default direction: km → mi.
- Validation via a Zod schema on the raw string: trim → non-empty → matches `^(\d+\.?\d*|\.\d+)$` → `Number` → `≤ 1e15`. Negative sign is rejected (distances are non-negative), so `-0` is rejected too.
- Conversion: `miToKm(x) = x * 1.609344`, `kmToMi(x) = x / 1.609344` (single constant `KM_PER_MILE`; never a rounded reciprocal).
- Display: `Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })` followed by a space and the unit `km` or `mi`; stored value is not rounded.

### Acceptance
Each item is observable and testable. IDs map to `docs/tasks/km-mile-converter/acceptance.json`.

- **AC-1** Given the page at `/` in its default km → mi direction · When the user types `10` · Then the result shows `6.213712 mi` without any submit action.
- **AC-2** Given the direction is mi → km · When the user types `10` · Then the result shows `16.09344 km`.
- **AC-3** Given `10` is entered in km → mi · When the user clicks "Swap units" · Then the input still contains `10`, the direction label reads mi → km and the result shows `16.09344 km`.
- **AC-4** Given the pure conversion functions · When called with `1` mi, `1.609344` km and 200 generated finite values in `[0, 1e15]` · Then `miToKm(1) === 1.609344`, `kmToMi(1.609344) === 1`, and `|kmToMi(miToKm(x)) − x| ≤ 1e-9·x` for every generated `x`.
- **AC-5** Given any direction · When the input is empty or whitespace only · Then the result is empty, no error message is shown and the input is not marked invalid.
- **AC-6** Given any direction · When the input is one of `abc`, `1,5`, `1e3`, `12.3.4`, `1 0` · Then the message "Enter a number using a dot (.) as the decimal separator" is shown, the input has `aria-invalid="true"` and is described by the message, and the result is empty.
- **AC-7** Given any direction · When the input is `-3` or `-0` · Then the message "Distance cannot be negative" is shown with the same invalid markup as AC-6 and the result is empty.
- **AC-8** Given any direction · When the input is a number greater than `1e15` (e.g. `1000000000000001`) · Then the message "Distance must be 1,000,000,000,000,000 or less" is shown with the same invalid markup as AC-6 and the result is empty.
- **AC-9** Given km → mi · When the input is `0`, `.5`, `5.`, `1000` · Then the results are `0 mi`, `0.310686 mi`, `3.106856 mi`, `621.371192 mi`; and given mi → km with `1000000` the result is `1,609,344 km` (grouping, ≤ 6 fraction digits, no trailing zeros).
- **AC-10** Given the page is rendered · When queried by role · Then there is exactly one textbox named "Distance", one button named "Swap units", and one `status` region holding the result; after an invalid entry is corrected to a valid one, the error message is removed and `aria-invalid` is cleared.
- **AC-11** Given the production build served by Playwright's `webServer` (or `BASE_URL` in CI) · When a `@smoke` test visits `/`, types `10` and reads the result · Then `6.213712 mi` is visible and no `pageerror` or console error was emitted.

## Success metric
Verify green (`pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build`) and `pnpm test:e2e --grep @smoke` passing locally with a saved Playwright trace as UI evidence.

## Constraints
- Stack per CLAUDE.md/research: Next.js 16 App Router, TypeScript strict (no `any`), Zod 4 at the input boundary, Vitest + Testing Library + jest-dom, Playwright; pnpm only; Node ≥ 22.12 (`.nvmrc` may be bumped to `22.12`).
- The page is a single `'use client'` component; no Server Actions, no network calls, no secrets, no `.env` changes. Synthetic numeric data only.
- `pnpm lint` must be `eslint .` (flat config); `@vitest/coverage-v8` must be a devDependency so `pnpm test -- --coverage` works in CI.
- PR size: the scaffold plus tooling will exceed the 400-line gate. Split into task 001 (scaffold + tooling, label `large-pr-approved` if needed) and task 002 (converter + tests + CHANGELOG + learning note), or label a single PR deliberately.
- Keep tests on the same code path as production: text input, not `type="number"`.

## Out of scope
- Fixing the disabled Netlify preview job (`DEVOS_E2E_PREVIEW`, "M4"); a `netlify.toml`; static export mode.
- Locale-aware number parsing or formatting other than fixed `en-US` output.
- Any styling beyond a readable, responsive single column.

## Open questions
- None blocking. Node pin (`22` vs `22.12`) and Vitest major are to be confirmed at install time (research Risks).
