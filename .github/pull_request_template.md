## Task
`docs/tasks/NNN-<slug>.md` · Closes #<n>

## What & why
<What changed and why, in 2-4 bullets.>

## Acceptance → tests
| AC | Test | Result |
|---|---|---|
| AC-<n> | `<file> › <test name>` | pass |

## Verify output
```
<paste the devos-verify / pnpm verify tail, including the VERIFY_RESULT line>
```

## Docs (definition of done)
- [ ] `CHANGELOG.md` entry under `## [Unreleased]`, or the `skip-changelog` label (no user-visible change)
- [ ] ADR in `docs/decisions/` for a significant decision, or "none needed"
- [ ] Learning note in `docs/learning/` + `INDEX.md` line (features), or "n/a (fix)"
- [ ] README / `docs/architecture.md` / `docs/runbook.md` updated where behavior or operations changed

## Screenshots / trace
<UI changes: before/after screenshots or a Playwright trace link. Otherwise "n/a".>

## Risk & rollback
<What could break, how we would notice, how to roll back.>

## Agent run
Model(s): <…> · turns: <…> · cost estimate: <…> · fix loops / retries: <…>
