# User stories: one-page kilometre ⇄ mile converter

PRD: `docs/prd/km-mile-converter.md` · Acceptance: `docs/tasks/km-mile-converter/acceptance.json` ·
Design: `docs/design/km-mile-converter.md`

Every `AC-n` below is the acceptance item of the same id in `acceptance.json`; each appears in exactly one story so
that its contract test keeps one owner. Display rule throughout: `halfExpand`, at most 3 fraction digits, no trailing
zeros, no grouping separators, `.` decimal. All example values are synthetic; the app holds no personal data.

## User stories

### S-1: Open the converter

As a visitor, I want to open a single page that shows two clearly labelled distance fields, so that I can start converting without reading instructions or creating an account.

- AC-1: Given the app is running, when a visitor opens /, then a level-1 heading and two empty text fields labelled "Kilometres" and "Miles" (role textbox, inputmode="decimal") render, and no error alert is shown.

### S-2: Convert kilometres to miles

As a visitor, I want to type a distance in kilometres and see the equivalent in miles immediately, so that I can read a metric distance in the unit I am used to.

- AC-3: Given the page is open, when "5" is typed into Kilometres, then "0", then Miles shows "3.107", then "0".

### S-3: Convert miles to kilometres

As a visitor, I want to type a distance in miles and see the equivalent in kilometres immediately, so that the converter works in whichever direction I happen to need.

- AC-4: Given the page is open, when "26.2" is typed into Miles, then "10", then Kilometres shows "42.165" (42.1648128 rounded halfExpand to 3 fraction digits), then "16.093".

### S-4: Read a clean, predictable result

As a visitor, I want the converted value shown with at most three decimals, no trailing zeros and no thousands separators, so that the result is easy to read and to copy into another document.

- AC-5: Given the page is open, when "1.609344", "100000" and "0.5" are typed in turn into Kilometres, then Miles shows "1" (not "1.000"), "62137.119" and "0.311" respectively (halfExpand, at most 3 fraction digits, no trailing zeros, no grouping separators).

### S-5: Trust the arithmetic

As a maintainer, I want the conversion to use the exact international factor 1.609344 as the single constant, so that results are correct, round-trips do not drift and nobody can introduce a second, slightly different constant.

- AC-2: Given the pure functions in src/lib/convert.ts, when milesToKm(1), kmToMiles(1) and milesToKm(kmToMiles(x)) for x in {0, 5, 26.2, 1e6} are called, then milesToKm(1) === 1.609344 exactly, kmToMiles(1) ≈ 0.621371192237334 within 1e-9, each round-trip ≈ x within 1e-9, and 1.609344 is the only conversion constant in src/ (no 0.621371 literal).

### S-6: Clear a field

As a visitor, I want clearing a field to clear the other field too without any error, so that an empty form never shows a stale or misleading value.

- AC-6: Given a field holds a valid value and the other shows its conversion, when the field is cleared or set to whitespace only, then the other field is cleared, no error alert is shown, and neither field has aria-invalid="true".

### S-7: Be told when my input is not a number

As a visitor, I want a clear, accessible message when what I typed is not a usable number, so that I know why no conversion appeared and how to fix it, whether I read the screen or use a screen reader.

- AC-7: Given the page is open, when "abc", "1e3", "1.2.3" or "--1" is typed into either field, then that field has aria-invalid="true" and aria-describedby pointing to an element with role="alert" whose text is "Enter a number, for example 12.5", and the other field is cleared.

### S-8: Be told when my input is out of range

As a visitor, I want a specific message when my number is negative or absurdly large, so that I understand the limit I hit rather than being told the value is "not a number".

- AC-8: Given the page is open, when "-3" is typed into either field, then the alert reads "Enter 0 or a positive number", the field has aria-invalid="true", and the other field is cleared.
- AC-9: Given the page is open, when "1000000000001" is typed into either field, then "1000000000000", then first the alert reads "Enter a number no larger than 1,000,000,000,000" and the other field is cleared; then no alert is shown and the other field shows the converted value.

### S-9: Use a decimal comma

As a visitor from a region that writes decimals with a comma, I want "1,5" to be understood as one and a half, so that I can type the way I normally write numbers, while ambiguous mixes of commas and dots are rejected rather than guessed.

- AC-10: Given the page is open, when "1,5" is typed into Kilometres, then "1,000.5", then "1,0,0", then Miles shows "0.932" for "1,5" (a single comma with no dot is a decimal separator); "1,000.5" and "1,0,0" each show the alert "Enter a number, for example 12.5".

### S-10: Recover from a mistake

As a visitor, I want the error to disappear and the conversion to appear as soon as I correct my input, so that a typo costs me nothing more than retyping.

- AC-11: Given a field shows the "Enter a number, for example 12.5" alert, when its text is replaced with "5", then the alert is removed, the field no longer has aria-invalid="true", and the other field shows the converted value.

### S-11: Convert privately, in the browser only

As a visitor, I want the conversion to happen entirely in my browser with nothing sent or stored, so that using the page leaves no trace and works without any backend.

- AC-12: Given the page is open in a real browser (authorization slot: not applicable, the app holds no user data), when a value is typed and converted, then no network request other than the document and its static assets is made, no cookie or localStorage/sessionStorage entry is written, and src/ contains no 'use server' module and no src/app/api/ route.

### S-12: Ship with a green pipeline

As a maintainer, I want a clean checkout to install, typecheck, lint, test, build and pass a browser smoke test with the project's standard commands, so that the pipeline proves the converter works before every merge and deploy.

- AC-13: Given a clean checkout on Node 22 with pnpm, when pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build runs, and then pnpm test:e2e -- --grep @smoke, then every command exits 0, and at least one test tagged @smoke opens /, types "5" into Kilometres and asserts Miles shows "3.107".

## Workflows

### Convert a distance (happy path)

1. The visitor opens `/` and sees the heading and two empty fields, Kilometres and Miles (S-1).
2. The visitor types a value into either field, for example "5" into Kilometres.
3. The page parses the typed text, converts it with the exact factor (S-5) and shows the rounded result in the other field, for example Miles "3.107" (S-2, S-4).
4. The visitor edits the same field or switches to the other field; the field last typed in becomes the source and the other field is recomputed from it on every keystroke (S-3). The rounded display value is never fed back into the computation, so alternating fields does not drift.
5. The visitor clears the field; the other field clears too and no error is shown (S-6).
6. Nothing is sent to a server or written to storage at any step (S-11).

### Handle invalid input and recover

```mermaid
flowchart TD
  A[Visitor types into a field] --> B{Trimmed text empty?}
  B -- yes --> C[Clear other field, no alert, no aria-invalid]
  B -- no --> D{Matches number grammar?\nsign, digits, at most one '.' or ','}
  D -- no --> E[Alert: Enter a number, for example 12.5\naria-invalid=true, other field cleared]
  D -- yes --> F{Value < 0?}
  F -- yes --> G[Alert: Enter 0 or a positive number\naria-invalid=true, other field cleared]
  F -- no --> H{Value > 1,000,000,000,000?}
  H -- yes --> I[Alert: Enter a number no larger than 1,000,000,000,000\naria-invalid=true, other field cleared]
  H -- no --> J[Other field shows converted, rounded value\nno alert, no aria-invalid]
  E --> K[Visitor corrects the text]
  G --> K
  I --> K
  K --> B
```

Examples: "abc", "1e3", "1.2.3", "--1", "1,000.5", "1,0,0" → not a number (S-7, S-9); "-3" → negative (S-8);
"1000000000001" → too large, "1000000000000" → accepted (S-8); "1,5" → 1.5 → Miles "0.932" (S-9); replacing an
invalid value with "5" removes the alert and shows the conversion (S-10).

### Verify and ship

1. The maintainer checks out the branch on Node 22 and runs `pnpm install --frozen-lockfile`.
2. The maintainer runs `pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build`; every command exits 0 (S-12). The unit and component tests cover S-1 to S-10 and the static half of S-11.
3. The maintainer runs `pnpm test:e2e -- --grep @smoke`; the single `@smoke` test opens `/`, types "5" into Kilometres, sees "3.107" in Miles, and asserts no fetch/XHR or cross-origin request, no cookie and no storage entry (S-11, S-12).
4. The Playwright trace is attached to the PR as UI evidence, and `ci / verify` runs the same non-browser commands on the PR.
