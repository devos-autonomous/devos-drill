# User stories: kilometre ↔ mile converter

PRD: [docs/prd/km-mile-converter.md](../prd/km-mile-converter.md) · Acceptance:
`docs/tasks/km-mile-converter/acceptance.json` · Design: [docs/design/km-mile-converter.md](../design/km-mile-converter.md)

Every acceptance id of the contract (AC-1 … AC-11) appears in exactly one story below. Display rule for
all results: `Intl.NumberFormat('en-US', { maximumFractionDigits: 4 })` + ` mi`/` km`. "Error rule": the
input has `aria-invalid="true"` and `aria-describedby` pointing at the message element, and the result is
empty. All example values are synthetic; the app stores no personal data.

## User stories

### S-1: Convert a distance live, in either direction

As a visitor, I want to type a distance and pick a direction, so that I immediately see the converted value without pressing a button.

- AC-1: Given the page at `/` with direction "Kilometres to miles" selected (default), when the user types `10` into the "Distance" input, then the `<output>` result (role `status`) reads `6.2137 mi` without any submit button being pressed.
- AC-2: Given the page with direction "Miles to kilometres" selected, when the user types `10` into the "Distance" input, then the result reads `16.0934 km`.
- AC-3: Given `10` entered with direction km → mi and the result showing `6.2137 mi`, when the user selects "Miles to kilometres", then the result reads `16.0934 km` without re-typing the value.

### S-2: Trust the numbers

As a visitor comparing distances (for example a race length of `42.195 km`), I want the conversion to use the exact international mile, so that the result is correct and converting back returns my original value.

- AC-4: Given the pure functions `kmToMiles` and `milesToKm` exported from `src/lib/convert.ts`, when called with `1`, `0.1`, `42.195`, `1e6` and `1e15`, then `milesToKm(1) === 1.609344` exactly and `|milesToKm(kmToMiles(x)) − x| ≤ 1e-12 · x` for every `x`.

### S-3: Be told in words what is wrong with my input

As a visitor who mistypes (including one using a screen reader), I want a plain-language message that names the problem, so that I can fix the input instead of guessing why nothing appears.

- AC-5: Given the page with `10` typed into the "Distance" input, when the user clears the input, or replaces its content with whitespace only (`"   "`), then the message `Enter a distance` is shown, the input has `aria-invalid="true"` and `aria-describedby` pointing at the message element, and the result is empty.
- AC-6: Given the page, when the user types `abc`, `12px`, `1,5` or `NaN`, then the message `Enter a number` is shown, the input has `aria-invalid="true"` and `aria-describedby` pointing at the message element, and the result is empty.
- AC-7: Given the page, when the user types `-5`, then the message `Distance cannot be negative` is shown, the input has `aria-invalid="true"` and `aria-describedby` pointing at the message element, and the result is empty.

### S-4: Enter edge-case values confidently

As a visitor entering very small, very large or scientifically written distances, I want zero, scientific notation and values up to the limit to be accepted and anything above the limit to be refused with the limit named, so that I know exactly which inputs the converter supports.

- AC-8: Given the page with direction km → mi, when the user types `1e15`, then clears and types `1e16`, then first the result reads `621,371,192,237,333.9 mi` with no error message and `aria-invalid` absent or `"false"`; then the message `Distance must be 1,000,000,000,000,000 or less` is shown, the input has `aria-invalid="true"` and `aria-describedby` pointing at the message element, and the result is empty.
- AC-9: Given the page with direction km → mi, when the user types `0`, then clears and types `1e3`, then the result reads `0 mi`, then `621.3712 mi`, no error message is shown, and `aria-invalid` is absent or `"false"`.

### S-5: Start from a clean, accessible page

As a screen-reader or mobile visitor opening the page for the first time, I want the untouched form to carry no error and to expose a polite live region and a decimal keyboard, so that I am not scolded before typing and later messages are announced to me.

- AC-10: Given the page just loaded with nothing typed, when the DOM is inspected, then the message element exists and is empty with `aria-live="polite"` and `aria-atomic="true"`; the "Distance" input has `type="text"` and `inputmode="decimal"` and `aria-invalid="true"` is not set.

### S-6: Know the deployed app works end to end

As a product owner releasing the app, I want an automated smoke check against the built app in a real browser, so that a broken deployment is caught before anyone relies on it.

- AC-11: Given the built app served at `BASE_URL` (or the Playwright `webServer` when `BASE_URL` is unset), when a Playwright test tagged `@smoke` on project `chromium` opens `/` and types `5` into the "Distance" input, then the heading "Kilometres ↔ miles" is visible and the result reads `3.1069 mi`.

## Workflows

### Convert a distance (happy path)

1. The visitor opens `/`. The heading "Kilometres ↔ miles" is visible, the "Distance" input is empty, the direction "Kilometres to miles" is checked, the message element is present but empty, and the result is empty (S-5).
2. The visitor types a value such as `10` into "Distance". On each keystroke the page parses the raw string, converts it and renders the formatted result, e.g. `6.2137 mi` (S-1).
3. The visitor selects "Miles to kilometres". The same raw value is re-converted and the result changes to `16.0934 km` with no re-typing (S-1).
4. The visitor may continue editing; the result always reflects the current value and direction.

### Recover from an invalid entry

1. The visitor has typed a value and sees a result.
2. The visitor edits the input into something invalid: empties it or leaves only whitespace (`Enter a distance`), types a non-number such as `12px` or `1,5` (`Enter a number`), types a negative such as `-5` (`Distance cannot be negative`), or exceeds the limit with `1e16` (`Distance must be 1,000,000,000,000,000 or less`) (S-3, S-4).
3. The message appears in the live region (announced politely to screen readers), the input is marked `aria-invalid="true"` with `aria-describedby` pointing at the message, and the result is cleared.
4. The visitor corrects the input (for example to `0`, `1e3` or `1e15`). The message empties, `aria-invalid` is removed, and the result reappears (S-4).

### Validation and display decision flow

```mermaid
flowchart TD
  A[Visitor edits Distance or changes direction] --> B{Field touched?}
  B -- no, pristine load --> C[No message, no aria-invalid, result empty]
  B -- yes --> D[parseDistance(raw)]
  D --> E{trimmed empty?}
  E -- yes --> M1["Enter a distance"]
  E -- no --> F{matches number regex?}
  F -- no --> M2["Enter a number"]
  F -- yes --> G{value < 0?}
  G -- yes --> M3["Distance cannot be negative"]
  G -- no --> H{value > 1e15?}
  H -- yes --> M4["Distance must be 1,000,000,000,000,000 or less"]
  H -- no --> I[convert(value, direction)]
  I --> J[formatDistance → e.g. 6.2137 mi]
  M1 --> K[Show message, aria-invalid=true, result empty]
  M2 --> K
  M3 --> K
  M4 --> K
```

### Release smoke check (owner)

1. CI builds the app (`pnpm build`) and either serves it via the Playwright `webServer` or targets an already deployed `BASE_URL`.
2. The `@smoke` Playwright test on project `chromium` opens `/`, asserts the heading "Kilometres ↔ miles" is visible, and types `5` into "Distance".
3. The test asserts the result reads `3.1069 mi` (S-6). A failure blocks the release; a pass confirms the deployed page converts correctly.
