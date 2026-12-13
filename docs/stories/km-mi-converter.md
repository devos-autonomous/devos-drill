# Stories: Kilometre ⇄ mile converter (one page)

PRD: `docs/prd/km-mi-converter.md` · Acceptance: `docs/tasks/km-mi-converter/acceptance.json` ·
Design: `docs/design/km-mi-converter.md`

Every acceptance id from the contract (AC-1 … AC-12) appears in exactly one story below; wording
follows the contract so each criterion keeps its test. All example values are synthetic distances.

## User stories

### S-1: Convert a distance live in either direction
As a visitor, I want to type a distance in kilometres or in miles and see the other unit immediately, so that I can convert without a calculator or a "Convert" button.

- AC-1: Given the page at / is loaded and both fields are empty, when the visitor types 10 in the kilometres field, then the miles field shows 6.213712 and a role="status" region reads "10 km = 6.213712 mi".
- AC-2: Given the page is loaded, when the visitor types 26.2 in the miles field, then the kilometres field shows 42.164813 and the role="status" region reads "26.2 mi = 42.164813 km".
- AC-12: Given the kilometres field shows the AC-5 error for "abc", when the visitor types 5 in the miles field, then the kilometres field shows 8.04672, has no aria-invalid and no error text, and the role="status" region reads "5 mi = 8.04672 km".

### S-2: Trust the arithmetic
As a visitor (runner, traveller, student), I want the conversion to use the exact international mile so that the numbers I copy elsewhere are correct and round-trips do not drift.

- AC-3: Given the pure module exports kmToMiles, milesToKm and KM_PER_MILE = 1.609344, when called with 1.609344 km, 1 mi, 0, and x = 123.456 round-tripped through milesToKm(kmToMiles(x)), then results are 1 mi, 1.609344 km, 0, and the round-trip equals x within 1e-9.

### S-3: Enter numbers the way people naturally write them
As a visitor, I want common decimal spellings (leading dot, trailing dot, surrounding spaces, zero) to be accepted, and a blank field to simply clear the result, so that I am not nagged by errors for harmless input.

- AC-8: Given the pure parseDistance function, when called with "0.5", ".5", "12.", " 7 ", "0", then it returns success with 0.5, 0.5, 12, 7, 0 respectively.
- AC-4: Given 10 is in the kilometres field and 6.213712 is shown in miles, when the visitor clears the kilometres field or enters only whitespace, then the miles field and the role="status" region are empty and no error text or aria-invalid is present.

### S-4: Be told clearly when input is not a valid distance
As a visitor, I want a specific, accessible error instead of a silently wrong number when I type something that is not a plain non-negative decimal, so that I can correct it with confidence.

- AC-5: Given the page is loaded, when the visitor enters any of "abc", "12abc", "1e3", "0x10", "1,5", "1.2.3", "--1" in a field, then that field has aria-invalid="true", the error "Enter a number using digits and an optional dot (.) decimal separator" is linked via aria-describedby, and the other field and the role="status" region are empty.
- AC-6: Given the page is loaded, when the visitor enters -5 in either field, then that field has aria-invalid="true" with the error "Distance cannot be negative" linked via aria-describedby, and the other field and the role="status" region are empty.
- AC-7: Given the page is loaded, when the visitor enters 1000000000000001 in either field, then replaces it with 1000000000000000, then for 1000000000000001 the field has aria-invalid="true" with the error "Enter a value of at most 1,000,000,000,000,000" linked via aria-describedby and the other field and the role="status" region are empty; for 1000000000000000 the field has no aria-invalid, no error text, and the other field is non-empty.

### S-5: Use the page with a screen reader or a phone
As a screen-reader or mobile user, I want labelled text inputs with a decimal keypad and results announced in a live region, so that the page works without sight or a desktop keyboard.

- AC-9: Given the page is rendered, when the DOM is inspected, then each field is an <input type="text" inputmode="decimal" autocomplete="off"> with a visible <label> ("Kilometres", "Miles"), and the result region has role="status".

### S-6: Edit a derived value wherever I am in the world
As a visitor whose browser uses a comma or grouped locale, I want the computed value to be written with a plain "." decimal and no grouping separator, so that I can keep typing in that field and it still parses.

- AC-11: Given the page is loaded, whatever the browser locale, when the visitor types 1000 in the miles field, then appends the digit 5 to the kilometres field, then after typing 1000 the kilometres field shows 1609.344 (no grouping separator, "." decimal) and the role="status" region reads "1000 mi = 1609.344 km"; after appending 5 the kilometres field reads 1609.3445, has no aria-invalid and no error text, and the miles field is non-empty.

### S-7: Verify the project from a fresh clone
As a maintainer, I want the four CI verify commands and the smoke e2e suite to exist and pass on a fresh checkout, so that every later change is gated by the same green pipeline.

- AC-10: Given a fresh clone after pnpm install --frozen-lockfile, when pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build runs, then pnpm test:e2e --grep @smoke runs against the built app, then every command exits 0 and the @smoke spec loads / and asserts AC-1 plus one invalid-input case.

## Workflows

### Convert kilometres to miles (happy path)
1. Visitor opens `/`; both fields are empty and the `role="status"` region exists but is blank.
2. Visitor focuses "Kilometres" (mobile shows a decimal keypad) and types `10`.
3. On each keystroke the raw string is validated; `10` parses as 10 km.
4. The "Miles" field is filled with `6.213712` and the status region announces "10 km = 6.213712 mi".
5. Visitor clears the field; the miles field and status region go blank with no error shown.

### Convert miles to kilometres and keep editing the result
1. Visitor types `1000` in "Miles"; "Kilometres" shows `1609.344` and status reads "1000 mi = 1609.344 km".
2. Visitor clicks into "Kilometres" and appends `5`; the field becomes the new source with raw value `1609.3445`.
3. The value re-parses (plain `.` decimal, no grouping) with no error; "Miles" is recomputed from it and the status updates.

### Recover from invalid input

```mermaid
flowchart TD
    A[Visitor types in a field] --> B{Trimmed value empty?}
    B -- yes --> C[Other field and status cleared; no error]
    B -- no --> D{Matches digits with optional single dot?}
    D -- no --> E["Error: Enter a number using digits and an optional dot (.) decimal separator"]
    D -- yes --> F{Negative?}
    F -- yes --> G["Error: Distance cannot be negative"]
    F -- no --> H{Above 1,000,000,000,000,000?}
    H -- yes --> I["Error: Enter a value of at most 1,000,000,000,000,000"]
    H -- no --> J[Other field shows converted value; status announces result]
    E --> K[Field gets aria-invalid and aria-describedby; other field and status empty]
    G --> K
    I --> K
    K --> L{Visitor edits the other field?}
    L -- yes --> M[Roles swap: error cleared, other field becomes source]
    L -- no --> A
    M --> B
```

### Verify the project (maintainer)
1. Clone the repository and run `pnpm install --frozen-lockfile` (Node ≥ 22.12 enforced by `engines`).
2. Run `pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build`; confirm every command exits 0 and the coverage table is printed.
3. Run `pnpm exec playwright install chromium` once, then `pnpm test:e2e --grep @smoke` against the built app.
4. The `@smoke` spec loads `/`, asserts AC-1 and one invalid-input case; attach the output or trace to the PR.
