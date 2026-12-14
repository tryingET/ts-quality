---
summary: "AK10709: deletion and metadata regions alone carry no mutation score, no mutation-missing penalty and an explicit not-applicable status."
read_when:
  - "When changing mutation eligibility, score budgets, or run projections"
type: "decision"
---

# Mutation evidence for diffs with no added lines

## Decision (2026-12-14)

The operator chose **visible not applicable, without a penalty**. A deletion anchor or a mode change has no new line to mutate. Treating unchanged neighbors as changed would test the wrong code. Treating zero results as a perfect score would claim evidence we do not have.

Previously a deletion-only check lost 25 confidence points for `mutation-missing`. A matching constitutional risk rule with `minMutationScore` could also report missing evidence and cost another 20 points. New checks remove both penalties for the specific scope below. This can change the overall verdict.

## Boundary

Use the [parsed regions](2026-12-13-added-line-changed-regions-and-stratified-selection.md), not the site count, to decide applicability. Require a nonempty changed file set, at least one region for each file, and only explicit `deletion` or `metadata` regions across the entire diff. There must be no mutation results. Do not widen selection to whole files.

One added line anywhere, even a comment or a line outside the source patterns, restores normal mutation policy. Empty scope, untyped legacy hunks and additional whole-file scope do not prove the absence of additions. A deleted file represented only by `+++ /dev/null` provides no region. Targeting, coverage filters and site budgets cannot confer n/a.

## Consequences

- `verdict.mutationEvidence` is `not-applicable`, `missing` or `measured`. Only killed or surviving mutants constitute a measurement. For n/a the result list stays empty, the evidence basis names `not-applicable`, and human summaries explain why instead of reporting `0/0`.
- The risk rule's mutation threshold alone does not apply. The stored constitution is unchanged. Baseline test failure, other risk limits and other evidence still affect the verdict. A passing overall outcome is not a passing mutation score.
- Projections use the recorded scope, not today's diff. Reprojecting an older verdict without the field retains the old pressure; rerun `check` to obtain the new assessment. No artifact migration is needed. To roll back, revert the change and rebuild `dist`.

## Verification

`test/mutation-applicability.test.mjs` exercises the CLI and saved packet, live projections, mixed diff and whole-file controls, a surviving mutant, unrelated failures and legacy input. `test/changed-region-consumers.test.mjs` and `test/unified-diff-parse.test.mjs` cover region selection and parsing.
