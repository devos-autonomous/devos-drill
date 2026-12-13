# run approach 1: Stop editing code: the size finding is a governance item no agent stage can close. Make the exemption verifiable in-repo (task file, PR body, CI-exact numstat) and hand the `large-pr-approved` label to the owner instead of looping Build→Review.

## Why the previous attempt failed
```
review round 3 still CHANGES_REQUESTED
```

## Plan
Build stage, next:

1. Touch nothing under src/, tests/, e2e/ or the toolchain configs. verify-4.txt is `VERIFY_RESULT: pass`; review-3's only finding is diff-size, and approach 1 (fix code, return "0 file(s)") has proven the Build loop cannot close it. Do not self-apply the label (`gh pr edit 11 --add-label large-pr-approved`): it is an owner approval, and agent stages have no GitHub token per auto-dev.yml lines 20-23.

2. Read-only probe, before anything else: `gh pr view 11 --repo devos-autonomous/devos-drill --json labels,baseRefName,url`. If it succeeds and the label is already present, paste that output verbatim into the PR body (step 4) — that is the in-diff evidence the reviewer said it could not find. If gh is denied/absent, record the exact error in the Build result; do not retry.

3. Measure the size with the exact CI formula from ci.yml:54 (PR base is `develop`): `git diff --numstat origin/develop...HEAD -- . ':!*lock*' ':!**/generated/**' ':!**/*.snap' | awk '{s+=$1+$2} END{print s+0}'`, plus a per-area breakdown (src/, tests/, e2e/, root configs, docs/prd+design+stories+decisions+learning, docs/auto-dev/). Record the numbers; do not try to game the exclusions.

4. Create the missing DoD #4 artifact `docs/tasks/001-km-mi-converter.md` (only `000-template.md` exists today): the three DAG tasks from docs/tasks/km-mi-converter/dag.json, the AC→test table (AC-1..12 from acceptance.json; AC-3/AC-8 passing in tests/convert.test.ts, the rest mapped to e2e/converter.spec.ts and e2e/smoke.spec.ts with e2e=skip noted), and a "Size" section with the step-3 numbers that cites docs/prd/km-mi-converter.md lines 110-111 and docs/design/km-mi-converter.md lines 181-191 as the pre-decided handling (`large-pr-approved` for the bootstrap PR; splitting rejected because the planning docs alone exceed 400 and the orchestrator opens one integration PR per run).

5. Regenerate docs/auto-dev/ad-20261213-0311-a-one-page-app-that/pr-body.md to the .github/pull_request_template.md shape (it is stale: lists AC-1..10 all "failing", empty Verify block). Fill: Task link to the new task file; AC-1..12 table; the VERIFY_RESULT line from verify-4.txt; Docs checklist (CHANGELOG entry exists; ADR-0002/0003 accepted; learning note + INDEX line exist; README/architecture/runbook updated by T-1/T-3); Screenshots: "n/a — e2e=skip, Chromium not downloadable in this environment; AC-10 evidence per design §AC-10 evidence"; Risk & rollback; and a "Size" line: "<N> changed lines by the ci/size formula; needs owner label `large-pr-approved` (PRD/design pre-decision); agent stages cannot set labels".

6. Commit as `docs(km-mi-converter): add task file and size evidence for the bootstrap PR` and end the Build result with an explicit escalation, so the orchestrator parks instead of re-reviewing: (a) owner applies `large-pr-approved` to PR #11; (b) because `labeled` is not a default `pull_request` activity type, the `ci / size` job must be re-run afterwards (`gh run rerun <id> --failed`, as ci.yml:58-59 already notes for skip-changelog); (c) the Review stage must be given `gh pr view 11 --json labels` output (read-only) or the reviewer will re-flag the same finding.

What is different from approach 1: approach 1 treated the finding as a code defect and let Build loop (fixed −0, then nothing). Approach 2 changes no product code, produces the two DoD artifacts that are actually missing, measures size the way CI does, and routes the one unresolvable item to the owner with the evidence attached.

## Sources
- docs/prd/km-mi-converter.md (lines 110-111: >400 expected for the bootstrap; split or label large-pr-approved)
- docs/design/km-mi-converter.md (lines 181-191 PR split table and 'label it large-pr-approved rather than split'; lines 193-199 AC-10 evidence; line 234 labels do not retrigger CI)
- docs/tasks/km-mi-converter/acceptance.json (statuses: AC-3/AC-8 passing, e2e-mapped items failing)
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/review-1.json, review-2.json, review-3.json (diff-size finding in all three rounds; 'gh access was denied')
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/verify-4.txt (VERIFY_RESULT: pass, e2e=skip)
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/log.md and state.json (Build returned '0 file(s)' twice after size findings; PR https://github.com/devos-autonomous/devos-drill/pull/11; gateApprovals file)
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/pr-body.md (stale: AC-1..10 'failing', empty Verify block)
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/diagnosis-1.md (earlier environment-only failure, now resolved)
- .github/workflows/ci.yml lines 42-59 (size job formula `git diff --numstat origin/$BASE...HEAD -- . ':!*lock*' ':!**/generated/**' ':!**/*.snap'`, label bypass; comment that labels do not re-trigger CI)
- .github/workflows/auto-dev.yml header lines 20-23 (agent stages get no GitHub token; only the orchestrator holds GH_TOKEN)
- .github/pull_request_template.md (required PR body sections)
- CLAUDE.md Definition of done #3 and #4
- https://cli.github.com/manual/gh_pr_edit (`gh pr edit <pr> --add-label <name>`)
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows (pull_request default types are opened/synchronize/reopened; `labeled` must be listed explicitly, so labeling does not re-run ci/size)
- https://git-scm.com/docs/git-diff (`git diff A...B` equals `git diff $(git merge-base A B) B`, the form CI uses)

## If this fails too, a human should decide
If this is still CHANGES_REQUESTED, Caleb must choose one: (a) label PR #11 `large-pr-approved`, re-run `ci / size`, and have the orchestrator pass `gh pr view --json labels` to the Review stage; or (b) change the rule for orchestrator integration PRs (e.g. the pending `ci/size-on-integration-flow` branch: exclude docs/ or raise the cap for bootstrap runs) and mirror it in CLAUDE.md DoD #3; or (c) require the Plan stage to split bootstrap runs into stacked PRs (scaffold → module → UI → planning docs) that the orchestrator can open and integrate. Without one of these, every bootstrap run on an empty repo will park at the same finding.
