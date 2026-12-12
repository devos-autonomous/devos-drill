# PRD: <title>

Class: <fix | feature | epic> · Owner: <name> · Status: <Draft | Approved (Gate 1)>

## Problem
<What hurts today, for whom, and the evidence.>

## Goals
- <Outcome 1>

## Non-goals
- <Explicitly out of scope>

## Users & stories
As a <role>, I want <capability> so that <benefit>.

### Acceptance
Each item is observable and testable. IDs are stable; they map to tests in `docs/tasks/<slug>/acceptance.json`.

- **AC-1**
  - Given <state>
  - When <action>
  - Then <observable result>
- **AC-2** (authorization)
  - Given <a user without the role>
  - When <they attempt the action>
  - Then <it is refused with …>

## Success metric
<PostHog event or SQL query, and the target value.>

## Constraints
<Performance, privacy (synthetic data only), compliance, deadlines.>

## Open questions
- <Question> (owner, due date)
