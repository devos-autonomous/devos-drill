---
# MADR 4.0.0 (https://adr.github.io/madr/)
status: rejected # withdrawn at design gate round 1 (not an ADR); number not reused
date: 2026-12-13
decision-makers: Caleb (+ AI: Claude Fable 5.1)
consulted: research `docs/auto-dev/ad-20261213-0311-a-one-page-app-that/research.md` (O8, Risk 12)
informed: implementer of `docs/tasks/km-mi-converter`
---

# Style the first page with a plain global stylesheet, not Tailwind

Withdrawn at design gate round 1; rationale folded into `docs/design/km-mi-converter.md` § Components ›
Decisions recorded here. Not an ADR (reversible in one PR). The file is kept so the number is not reused.

## Context and Problem Statement

`create-next-app` scaffolds Tailwind by default. The PRD puts "design-system styling beyond a clean
single-column layout" and dark-mode tokens out of scope, the bootstrap PR is already close to the
400-line cap, and Tailwind v4's configuration was not researched. Does the scaffold include Tailwind?

## Decision Drivers

* Smallest diff and dependency list for the bootstrap PR.
* Nothing unverified in the toolchain (Tailwind v4 specifics are unresearched).
* Do not pre-empt a later design brief that may choose a design system.

## Considered Options

* A. Plain CSS: one `src/app/globals.css` (layout, focus ring, error colour); `--no-tailwind`.
* B. Tailwind (scaffold default) with utility classes in the component.

## Decision Outcome

Chosen option: "A. Plain CSS", because one page with two fields needs ~30 lines of CSS, which is smaller
than Tailwind's config plus `@import` plus PostCSS wiring, and it adds no unverified tooling. Tailwind can
be added later in a single PR without rewriting the page.

### Consequences

* Good, because the scaffold PR has fewer files and no PostCSS/Tailwind dependencies.
* Good, because the lint/typecheck/test pipeline has fewer moving parts to prove in AC-10.
* Bad, because a later design brief that picks Tailwind will migrate this page's classes (small).
* Follow-up: none.

### Confirmation

`package.json` lists no `tailwindcss`/`@tailwindcss/postcss`; `src/app/globals.css` exists and is the only
stylesheet (reviewer check at Gate 3).

## Pros and Cons of the Options

### A. Plain CSS

* Good, because it is tiny and dependency-free.
* Bad, because it offers no token system for later pages.

### B. Tailwind

* Good, because it is the generator default and scales to many pages.
* Bad, because it adds unresearched v4 config and extra lines to a PR at the size cap. Rejected because
  the page does not need it yet.

## More Information

* Revisit if: a UI design brief (`/dev:ui-build`) chooses a token system, or a second page is added.
* Learn more: Tailwind v4 CSS-first configuration · sources checked: create-next-app CLI reference (via
  the research notes, 2026-12-13).
