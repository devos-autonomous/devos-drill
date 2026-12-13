# run approach 2: Stop looping on an owner-only gate: change no code; correct the one wrong instruction (label + `gh run rerun` can't work, re-runs reuse the original event payload) and give the owner one action that yields a fresh pull_request event so ci/size and the reviewer both see the label.

## Why the previous attempt failed
```
review round 3 still CHANGES_REQUESTED
```

## Plan
Build stage, next (≤ 2 doc files, zero code):

1. Touch nothing in src/, tests/, e2e/, configs, CHANGELOG, ADRs or learning notes. verify-7.txt is green; review-6 has exactly one finding (diff-size) and reviews 1–6 prove no in-repo change closes it: the reviewer cannot read labels and has no gh. Do not retry approach 1's 'gh pr view' probe either (review-3: gh denied for agent stages; auto-dev.yml 20–23: no token).

2. Do not attempt a split on the branch. By the CI formula (ci.yml:54, base develop) the branch is 3,269 lines; the irreducible part is already > 400: tests/ 170 + e2e/ 184 are contract tests (role-guard forbids editing them), src/ 179, plus DoD-required PRD/design/ADRs/learning. The PRD (line 110) and design (line 190) pre-decided the label route; record in the Build result that split was evaluated and is impossible without violating DoD 1 or the role-guard.

3. Fix the mechanically wrong owner instruction in docs/tasks/001-km-mi-converter.md (lines 67–68, 79) and docs/auto-dev/…/pr-body.md (line 43). Today they say "apply `large-pr-approved`, then `gh run rerun <id> --failed`". The size job reads LABELS from `github.event.pull_request.labels` (ci.yml:51), i.e. the payload of the event that triggered the run; a re-run reuses that original event, so a label added afterwards is not in it and `ci / size` stays red. Replace with: "Apply `large-pr-approved` to PR #11, then produce a fresh `pull_request` event: either push any commit to the branch (synchronize; the orchestrator's next push does this) or, owner-only, add `types: [opened, synchronize, reopened, labeled]` to `on.pull_request` in ci.yml so labeling itself re-runs CI (workflow edits are out of the run's reach: DEVOS_PUSH_TOKEN has no Workflows permission)." Keep ci.yml itself untouched.

4. In the same two files, add the second owner choice so the park is self-explanatory: (b) exempt orchestrator integration PRs from the 400-line count (e.g. exclude docs/auto-dev/** and the planning-doc dirs in ci.yml:54 and mirror it in CLAUDE.md DoD 3); (c) or make bootstrap runs two auto-dev runs (scaffold idea, then feature idea). Note that (c) still exceeds 400 per run because planning docs alone are ~1,100 lines, so (c) is not a real option unless combined with (b).

5. Commit as `docs(km-mi-converter): correct the large-pr-approved re-trigger steps for the owner` (why: labels are read from the triggering event payload, so a job re-run cannot pick them up). Build result: "0 code files; the remaining finding is owner-gated; see Owner actions". Expect review round 7 to repeat diff-size: that is the designed outcome, the run parks after approach 2 with the open question below instead of spending more review rounds.

6. Orchestrator side (not Build, for the owner/ADR-011 backlog): the Review stage needs a label read-through for integration PRs (the orchestrator already holds GH_TOKEN and uses labels for gates via `--gate-approvals label`), or a rule that a finding of category `diff-size` on an orchestrator integration PR is reported, not blocking. Without one of these every bootstrap run on an empty repo parks here.

## Sources
- docs/prd/km-mi-converter.md lines 110-111 (bootstrap > 400 expected; split or label)
- docs/design/km-mi-converter.md lines 181-191 (PR split table; 'label it large-pr-approved rather than split'), line 234
- docs/tasks/km-mi-converter/acceptance.json (AC-3/AC-8 passing; e2e items failing/e2e=skip)
- docs/tasks/001-km-mi-converter.md lines 47-79 (CI-formula size table: 3269 total, 1855 w/o docs/auto-dev, src 179 / tests 170 / e2e 184; owner actions incl. the 'gh run rerun' step)
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/review-1..6.json (diff-size in every round; round 6 is diff-size only; 'gh access was denied')
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/verify-7.txt (VERIFY_RESULT: pass, e2e=skip)
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/approach-run-1.md and approaches.md (approach 1 = document + escalate; still CHANGES_REQUESTED)
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/state.json and log.md (Build 0-file rounds still re-enter Review; PR #11; role-guard blocks on gh/git for reviewers; contract tests are not editable by the implementer)
- docs/auto-dev/ad-20261213-0311-a-one-page-app-that/pr-body.md line 43 (size section with the rerun instruction)
- .github/workflows/ci.yml lines 42-59 (size job: LABELS from github.event.pull_request.labels, numstat formula, label bypass, comment 'labels do not re-trigger CI, re-run the job')
- .github/workflows/auto-dev.yml lines 16-23, 84, 91, 105 (agent stages have no GitHub token; DEVOS_PUSH_TOKEN never has Workflows permission; orchestrator holds GH_TOKEN and uses --gate-approvals label)
- CLAUDE.md Definition of done 3 and Forbidden (no edits to workflows/lockfiles, no scope creep)
- GitHub Docs, Events that trigger workflows, pull_request: default activity types are opened/synchronize/reopened; 'labeled' must be listed in types (https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request)
- GitHub Docs, Re-running workflows and jobs: a re-run uses the same GITHUB_SHA/GITHUB_REF and the original event of the triggering run, so github.event (including pull_request.labels) is the original payload (https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/re-running-workflows-and-jobs) — cited from the official docs; not re-fetched in this session (no shell/web budget), the Build stage should confirm before editing the owner instructions
- GitHub Docs, Contexts: github.event is the full webhook event payload (https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#github-context)

## If this fails too, a human should decide
Caleb must pick how integration PRs opened by the orchestrator satisfy DoD 3, because an agent can neither label nor split them: (a) keep the 400-line rule and make `large-pr-approved` a standing owner step for every run (label PR #11, then push/`labeled` trigger so ci/size sees it, and give the Review stage a label read-through so it stops flagging diff-size), or (b) change the rule for orchestrator integration PRs (exclude docs/auto-dev/** and planning docs from the count in ci.yml:54, mirror in CLAUDE.md DoD 3). Until one is chosen, every bootstrap run on an empty repo will park at this exact finding.
