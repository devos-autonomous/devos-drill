# PRD: Kilometre ⇄ mile converter (one page)

Class: feature · Owner: auto-dev `ad-20261213-0311` · Status: Draft
Research: `docs/auto-dev/ad-20261213-0311-a-one-page-app-that/research.md`

## Problem
The repository holds only Dev OS scaffolding: no `package.json`, no `src/`, so none of the four CI
verify commands exist. We need a first, deliberately small product page that proves the stack end
to end (Next.js 16 App Router, TypeScript strict, pnpm, Vitest, Playwright) and is useful on its
own: a converter between kilometres and miles that rejects bad input instead of silently
producing nonsense (`Number("")` → `0`, `parseFloat("12abc")` → `12`).

## Goals
- One page at `/` with two linked fields (km, mi); typing in either updates the other live.
- Exact international mile: `KM_PER_MILE = 1.609344` (NIST SP 811 B.8); no rounded reciprocal.
- Validation on the raw string with Zod; clear, accessible error messages (WCAG ARIA21/ARIA19).
- Pure, framework-free conversion/validation module in `src/lib/` with unit, component and
  `@smoke` e2e tests; `pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build` green.

## Non-goals
- Other units, history, persistence, sharing links, backend, auth (no user data → the template's
  authorization AC does not apply), analytics, i18n of UI copy.

## Users & stories
As a visitor, I want to type a distance in km or mi and see the other unit instantly so that I
can convert without a calculator. As a screen-reader or mobile user, I want a decimal keypad and
announced errors/results so that the page works without sight or a desktop keyboard.

### Acceptance
Each item is observable and testable; IDs map to `docs/tasks/km-mi-converter/acceptance.json`.
Display format: full-precision number in state; shown via `Intl.NumberFormat` with
`maximumFractionDigits: 6` (tests pin `en-US`).

- **AC-1** km → mi
  - Given the page at `/` is loaded and both fields are empty
  - When the visitor types `10` in the kilometres field
  - Then the miles field shows `6.213712` and a `role="status"` region reads `10 km = 6.213712 mi`
- **AC-2** mi → km
  - Given the page is loaded
  - When the visitor types `26.2` in the miles field
  - Then the kilometres field shows `42.164813` (26.2 × 1.609344 = 42.1648128)
- **AC-3** exact factor and round-trip
  - Given the pure module `kmToMiles` / `milesToKm`
  - When called with `1.609344` km, `1` mi, `0`, and `x = 123.456` round-tripped
  - Then results are `1` mi, `1.609344` km, `0`, and `milesToKm(kmToMiles(x))` ≈ `x` (within 1e-9)
- **AC-4** empty input clears, no error
  - Given `10` is in the km field and `6.213712` is shown in mi
  - When the visitor clears the km field (or enters only whitespace)
  - Then the mi field and the status region are empty and no error or `aria-invalid` is shown
- **AC-5** non-numeric input is rejected
  - Given the page is loaded
  - When the visitor enters any of `abc`, `12abc`, `1e3`, `0x10`, `1,5`, `1.2.3`, `--1`
  - Then the field has `aria-invalid="true"`, an error "Enter a number using digits and an
    optional dot (.) decimal separator" is linked via `aria-describedby`, and the other field is empty
- **AC-6** negative distance is rejected
  - Given the page is loaded
  - When the visitor enters `-5` in either field
  - Then the field is `aria-invalid` with error "Distance cannot be negative" and no result is shown
- **AC-7** overflow is rejected
  - Given the page is loaded
  - When the visitor enters a value greater than `1000000000000000` (1e15) in either field
  - Then the field is `aria-invalid` with error "Enter a value of at most 1,000,000,000,000,000"
- **AC-8** accepted decimal forms
  - Given the pure `parseDistance` function
  - When called with `"0.5"`, `".5"`, `"12."`, `" 7 "`, `"0"`
  - Then it returns success with `0.5`, `0.5`, `12`, `7`, `0`
- **AC-9** accessible inputs
  - Given the page is rendered
  - When inspected
  - Then each field is an `<input type="text" inputmode="decimal" autocomplete="off">` with a
    visible `<label>` ("Kilometres", "Miles"), and the result region has `role="status"`
- **AC-10** project verifies
  - Given a fresh clone with `pnpm install --frozen-lockfile`
  - When `pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build` runs
  - Then every command exits 0, and `pnpm test:e2e --grep @smoke` passes against the built app

## Constraints
- Stack per CLAUDE.md: Next.js 16 App Router, React 19, TypeScript 5.x strict (no `any`), pnpm,
  ESLint 9 flat config via `eslint .` (`next lint` is gone), Vitest (`vitest run`) +
  `@vitest/coverage-v8` + RTL + jest-dom (`/vitest` entry), Playwright project named `chromium`,
  `use.baseURL` from `BASE_URL` with `webServer` skipped when set. `.nvmrc` pinned to ≥ 22.12.
- Converter is a `'use client'` component rendered by a server `page.tsx`; math/validation in
  `src/lib/convert.ts`; the Zod schema validates the trimmed string (never `z.coerce.number()`).
- Error text appears only when the field is non-empty (ARIA21); tests assert our own messages.
- Tests use `toBeCloseTo` or formatted strings, never exact equality on derived doubles.
- Diff > 400 lines is expected for the bootstrap: split into `chore: scaffold` + `feat: converter`
  PRs or label `large-pr-approved`. `coverage/`, `.next/`, `test-results/` in `.gitignore`.
- Synthetic data only; no PII exists in this feature.

## Out of scope
- Comma decimal separator / thousands grouping on input (rejected with the AC-5 message).
- Static export (`output: 'export'`), Netlify preview path fix in `ci.yml`, design-system styling
  beyond a clean single-column layout, dark-mode tokens, ADRs (no hard-to-reverse decision).

## Open questions
- None blocking. Comma-as-decimal input may be revisited if mobile users on `,` locales report friction.
