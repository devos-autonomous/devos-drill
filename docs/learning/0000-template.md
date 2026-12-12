# <Topic: what we built, e.g. "Idempotent webhook ingestion">

Date: YYYY-MM-DD · Related ADRs: <docs/decisions/NNNN-title.md, or none> · PR: <#n>

<!-- Copy to docs/learning/YYYY-MM-DD-<topic>.md after each feature (/dev:learn-note), then add a
line to docs/learning/INDEX.md under the concept it teaches. Delete sections that do not apply. -->

## 1. Problem
<What hurt, for whom, and the constraints, in 3–5 lines.>

## 2. Design and why
<The approach and the reasoning behind it. A Mermaid diagram when there is more than one moving part.>

```mermaid
flowchart LR
  A[Client] --> B[Route handler] --> C[(Database)]
```

## 3. Alternatives and trade-offs
| Option | Pros | Cons | Why not chosen |
|---|---|---|---|
| <Chosen> | | | (chosen) |
| <Alternative> | | | |

## 4. Concepts and patterns
- **<Named concept, e.g. "optimistic concurrency">**: what it is, in one line, and where it lives
  (`src/lib/<file>.ts:<line>`).

## 5. Pitfalls avoided
- <The mistake a first attempt would make, and what prevents it here (a test, a constraint, a type).>

## 6. Explain it in an interview (60 seconds)
<Problem → design → trade-offs → what changes at 10x scale. Speak it out loud once.>

## 7. Practice
**System design question:** <a question this feature prepares you to answer>

**Implementation question:** <a question about the code itself, e.g. "how would you make X retry-safe?">

**LeetCode-style problem** (only when an algorithm or data structure is involved):

> **<Title>** · Difficulty: <Easy | Medium | Hard>
>
> <Problem description.>
>
> **Example 1**
> Input: `<input>`
> Output: `<output>`
> Explanation: <why>
>
> **Constraints**
> - `<e.g. 1 <= n <= 10^5>`

## 8. Go deeper
- <Official doc, paper or book chapter, with what to read in it.>
