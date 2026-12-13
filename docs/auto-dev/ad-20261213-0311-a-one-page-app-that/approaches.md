# Approaches: run ad-20261213-0311-a-one-page-app-that



Self-resolution (ADR-011): each unit gets at most 3 different approaches, then it is parked.



## run
- approach 1: Stop editing code: the size finding is a governance item no agent stage can close. Make the exemption verifiable in-repo (task file, PR body, CI-exact numstat) and hand the `large-pr-approved` label to the owner instead of looping Build→Review.
  - after: review round 3 still CHANGES_REQUESTED
- approach 2: Stop looping on an owner-only gate: change no code; correct the one wrong instruction (label + `gh run rerun` can't work, re-runs reuse the original event payload) and give the owner one action that yields a fresh pull_request event so ci/size and the reviewer both see the label.
  - after: review round 3 still CHANGES_REQUESTED
