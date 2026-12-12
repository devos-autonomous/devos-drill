---
# MADR 4.0.0 (https://adr.github.io/madr/). Copy to docs/decisions/NNNN-title-with-dashes.md,
# next free number. Never edit the decision of an accepted ADR: write a new one that supersedes it.
status: proposed # proposed | accepted | rejected | deprecated | superseded by NNNN-title
date: YYYY-MM-DD # last update
decision-makers: Caleb (+ AI: <model>)
consulted: <optional: people or agents asked for input>
informed: <optional: who is told afterwards>
---

# <Short title in active voice: the problem and the chosen solution>

## Context and Problem Statement

<2–4 sentences: the situation, the forces at play, and the question being decided. Link the PRD,
issue or task.>

## Decision Drivers

* <driver, e.g. correctness under concurrent writes>
* <driver, e.g. cost at 10x today's traffic>

## Considered Options

* <Option A>
* <Option B>
* <Option C>

## Decision Outcome

Chosen option: "<Option A>", because <the drivers it satisfies and the trade-off accepted>.

### Consequences

* Good, because <what becomes easier>.
* Bad, because <what becomes harder or the cost accepted>.
* Follow-up: <work this creates, with an issue link>.

### Confirmation

<How compliance is checked: a test, a lint or ast-grep rule, a CI step, a reviewer checklist item,
or a metric with its threshold.>

## Pros and Cons of the Options

### <Option A>

* Good, because <argument>.
* Neutral, because <argument>.
* Bad, because <argument>.

### <Option B>

* Good, because <argument>.
* Bad, because <argument>. Rejected because <the deciding reason>.

## More Information

* Revisit if: <the observable condition that would reopen this decision>.
* Learn more: <the concept worth studying, e.g. "outbox pattern"> · sources checked: <official
  docs, changelogs or versions verified, with dates>.
