# Stories: one-page kilometres ⇄ miles converter

PRD: [docs/prd/km-mi-converter.md](../prd/km-mi-converter.md) ·
Acceptance: `docs/tasks/km-mi-converter/acceptance.json` (AC-1..AC-13) ·
Design: [docs/design/km-mi-converter.md](../design/km-mi-converter.md)

Every acceptance id appears in exactly one story below; wording follows `acceptance.json`.
All numbers in examples are synthetic.

## User stories

### S-1: Open the converter

As a visitor, I want a single page with a labelled distance field and a direction control ready to use, so that I can start converting without reading instructions or clicking anything first.

- AC-1: Given the app is running, when a visitor opens `/`, then the page shows a level-1 heading, a text field labelled "Distance" (`type="text"`, `inputmode="decimal"`), a direction control whose default selection is `km → mi`, the result region is present and empty, and no error message is rendered.
- AC-7: Given any direction is selected, when the Distance field is empty or contains only whitespace, then the result region is present and empty, no error message is rendered, and the field has no `aria-invalid` attribute.

### S-2: Convert a distance live

As a visitor, I want the converted value to appear as I type, in either direction, so that I see a trustworthy result instantly without pressing a button.

- AC-2: Given the direction is `km → mi`, when the visitor enters `100`, then ` 100 ` (surrounding spaces), then `.5` in the Distance field, then without pressing any button the `aria-live="polite"` result region reads `62.137 mi`, `62.137 mi` and `0.311 mi` respectively.
- AC-3: Given the direction is `mi → km`, when the visitor enters `10` in the Distance field, then the result region reads `16.093 km`.
- AC-4: Given `100` is entered with direction `km → mi` and the result reads `62.137 mi`, when the visitor switches the direction to `mi → km`, then the result region reads `160.934 km` without re-entering the value.

### S-3: Trust the arithmetic and the formatting

As a visitor, I want conversions to use the exact international factor and to be shown rounded in a predictable way, so that the number on screen is correct and readable rather than a float artefact.

- AC-5: Given the pure functions `kmToMi` and `miToKm` in `src/lib/conversion.ts`, when `miToKm(1)`, `kmToMi(1.609344)` and the round trip `kmToMi(miToKm(x))` for x in {0, 1, 0.1, 123.456, 1e12} are evaluated, then `miToKm(1)` is exactly 1.609344, |`kmToMi(1.609344)` − 1| ≤ 1e-12, |`kmToMi(miToKm(x))` − x| ≤ 1e-12 · max(1, |x|) for every sample x, and `src/lib/conversion.ts` exports `MI_IN_KM = 1.609344` and the literal `1.609344` appears exactly once in the module source.
- AC-6: Given the `formatDistance` function, when it is called with (1609.344, "km"), (0.62137, "mi"), (1.2427, "mi"), (0.0625, "km") and (0, "mi"), then it returns `1,609.344 km`, `0.621 mi`, `1.243 mi`, `0.063 km` and `0 mi` respectively (en-GB, at most 3 fraction digits, halfExpand rounding — 0.0625 is an exact tie that halfEven would render as 0.062 — no forced trailing zeros).

### S-4: Be told exactly what to fix when the input is invalid

As a visitor who mistypes, I want a plain-text message that names the fix and is linked to the field for assistive technology, so that I never get a wrong number silently and know how to correct my entry.

- AC-8: Given any direction is selected, when the Distance field contains any of `abc`, `12abc`, `1.2.3`, `1e3`, `0x10`, `Infinity`, `NaN`, `1,000`, `-abc`, `.`, then the error text "Enter a number such as 12.5" is rendered, the field has `aria-invalid="true"` and an `aria-describedby` that references the error element's id, and the result region is present and empty.
- AC-9: Given any direction is selected, when the Distance field contains `1,5` or `12,50`, then the error text "Use a dot as the decimal separator, for example 1.5" is rendered with `aria-invalid="true"` on the field, and the result region is present and empty.
- AC-10: Given the direction is `km → mi`, when the Distance field contains `-5` or `-0.5`, then the error text "Distance cannot be negative" is rendered with `aria-invalid="true"` on the field and the result region is present and empty; when the field contains `-0` no error is rendered and the result region reads `0 mi`.
- AC-11: Given any direction is selected, when the Distance field contains `1000000000001` or `1000000000000.5` (greater than 1e12), then the error text "Enter a distance of at most 1,000,000,000,000" is rendered with `aria-invalid="true"` on the field and the result region is present and empty; `1000000000000` is accepted: no error is rendered and the result region is non-empty.

### S-5: Recover from an error by correcting the value

As a visitor, I want the error to disappear and the result to appear the moment I fix my entry, so that I am not left with a stale warning after typing a valid distance.

- AC-12: Given the Distance field contains `abc` and the AC-8 error is rendered, when the visitor replaces the value with `5` with direction `km → mi`, then the error element is removed, `aria-invalid` is no longer present on the field, and the result region reads `3.107 mi`.

### S-6: Verify the whole project from a clean checkout

As a maintainer, I want install, typecheck, lint, unit tests, build and a browser smoke test to pass on a clean checkout with one command sequence, so that CI and I can trust that the page works end to end before any deploy.

- AC-13: Given a clean checkout on the Node version in `.nvmrc`, pnpm pinned via `package.json` `packageManager`, and `BASE_URL` unset, when `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test -- --coverage`, `pnpm build` and `pnpm exec playwright install chromium` are run in sequence, then `pnpm test:e2e -- --project=chromium --grep @smoke` runs against the Playwright `webServer`, then every command exits 0 and at least one Playwright test tagged `@smoke` runs and passes, covering the AC-2 happy path (`100` → `62.137 mi`) and the AC-8 error path (`abc` → error text) against the served page.

## Workflows

### Convert kilometres to miles (happy path)

1. The visitor opens `/`; the heading, the empty "Distance" field, the direction control set to `km → mi` and an empty result region are shown (S-1).
2. The visitor types `100` into "Distance"; no submit is needed.
3. On each change the page trims the text, parses it, converts with `kmToMi`, and formats the result.
4. The `aria-live="polite"` result region reads `62.137 mi` (S-2).
5. The visitor switches the direction control to `mi → km`; the same value is re-converted and the result reads `160.934 km` (S-2).
6. The visitor clears the field; the result region stays mounted but empty and no error is shown (S-1).

### Mistype, read the message, fix the value

1. The visitor types `abc` into "Distance".
2. The parser rejects it; the error "Enter a number such as 12.5" is rendered below the field, the field gets `aria-invalid="true"` and `aria-describedby` pointing at the error element, and the result region is empty (S-4).
3. The visitor reads the message, selects the field contents and types `5`.
4. The parser accepts `5`; the error element is removed, `aria-invalid` is dropped, and the result region reads `3.107 mi` (S-5).

### Input validation decision flow

```mermaid
flowchart TD
    A[Visitor changes Distance field] --> B[Trim text]
    B --> C{Empty?}
    C -- yes --> D[No value, no error, result region empty]
    C -- no --> E{Matches negative number pattern?}
    E -- yes, value is zero --> F[Value +0]
    E -- yes, non-zero --> G["Error: Distance cannot be negative"]
    E -- no --> H{Matches digits,comma,1-2 digits?}
    H -- yes --> I["Error: Use a dot as the decimal separator, for example 1.5"]
    H -- no --> J{Matches plain decimal number?}
    J -- no --> K["Error: Enter a number such as 12.5"]
    J -- yes --> L{Number > 1,000,000,000,000?}
    L -- yes --> M["Error: Enter a distance of at most 1,000,000,000,000"]
    L -- no --> N[Value = Number of text]
    F --> O[Convert in selected direction, format en-GB max 3 fraction digits, show in result region]
    N --> O
    G --> P[Render error, aria-invalid=true, aria-describedby, result region empty]
    I --> P
    K --> P
    M --> P
```

### Verify from a clean checkout (maintainer)

1. Clone the repository and use the Node version in `.nvmrc`; leave `BASE_URL` unset.
2. Run `pnpm install --frozen-lockfile`.
3. Run `pnpm typecheck`, then `pnpm lint`.
4. Run `pnpm test -- --coverage` (unit tests for S-3 and the parser; component tests for S-1, S-2, S-4, S-5).
5. Run `pnpm build`, then `pnpm exec playwright install chromium`.
6. Run `pnpm test:e2e -- --project=chromium --grep @smoke`; Playwright starts the `webServer`, opens `/`, fills `100` and checks `62.137 mi`, then fills `abc` and checks the error text.
7. Every command exits 0 and at least one `@smoke` test passed (S-6); the same sequence runs in `ci / verify`.
