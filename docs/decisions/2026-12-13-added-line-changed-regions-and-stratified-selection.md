---
summary: "AK10693/AK10694: parse unified diff hunk bodies into added/modified new-side line runs, empty-interval deletion anchors, and zero-line metadata regions."
read_when:
  - "When changing unified diff parsing, changedRegions semantics, CRAP changed-function attribution, or trend hunk comparability"
type: "decision"
---

# Added-line changed regions and deletion anchors

## Basis

An audit of a real multi-hunk `git diff -U3` run (`obsidian-excalidraw-layer-manager`) showed that `parseUnifiedDiff` read only `+++ b/` headers and `@@` header ranges, ignoring hunk bodies. A pure-deletion hunk with `-U3` context therefore produced a 6-line changed region made entirely of unchanged context lines, while `-U0` `+N,0` deletion headers leaked line `N`. Compounding defects in header parsing (`+++ /dev/null` leaving `currentFile` bound, trailing TAB on paths with spaces, C-escaped quoted UTF-8 paths, and mid-hunk `+++ b/` added content lines) could misattribute hunks or fail open to whole-file eligibility.

This is a breaking evidence change under the alpha policy (`2026-03-19-alpha-breaking-changes-allowed.md`): `changedRegions`, changed-CRAP attribution, and trend hunk comparability can change for the same unified diff when context or pure-deletion hunks are present.

## Design

- **Changed lines mean added or modified new-side lines (`AK10693`).** `parseUnifiedDiff` parses each hunk body using the header's old/new line counts so diff headers are only recognized between hunks. Contiguous `+` lines coalesce into `kind: 'added'` regions, while `' '` context lines are excluded. Each region keeps the additive `hunkSpan` header range for explainability and diagnostics.
- **Pure deletions use empty-interval anchors (`kind: 'deletion'`).** A deletion with no adjacent `+` lines emits `span: { startLine: anchor + 1, endLine: anchor }` where `anchor` is the surviving new-side line immediately before the gap (`0` at top-of-file). Identical deletion anchors are produced regardless of `-U0` or `-U3` context width, avoiding both the `+N,0` one-line leak and the zero-region whole-file fallback.
- **Metadata-only diffs (`kind: 'metadata'`).** Rename-only and mode-only diff sections record the file identity with an empty `{ startLine: 1, endLine: 0 }` span so `changedFiles` includes the file without widening mutation or CRAP analysis to the entire file. Deleted files (`+++ /dev/null`) reset `currentFile` and emit no regions.
- **Header-only compatibility.** Synthetic header-only hunks (such as `@@ -0,0 +1,N @@` without a body) keep their legacy header range, except `+N,0` which emits a deletion anchor.
- **Consumer semantics (`AK10694`).**
  - `crap4ts` marks a function changed for a `deletion` region only when the function strictly contains the deletion gap (`span.startLine <= anchor && span.endLine >= anchor + 1`); top-level deletions between functions mark neither neighbor, and `metadata` regions mark zero functions.
  - `ts-mutate` skips `deletion` and `metadata` regions explicitly (even for multi-line expressions spanning a deletion gap) while preserving non-empty `fileRegions` so files never widen back to whole-file scope.
  - `invariants` reports `deletion-only` and `metadata-only` regions distinctly rather than warning that no mutation sites were selected.
  - `trend` includes region `kind` in `changedRegionSignatures`, so runs across the parser boundary report `changed hunk scope differs` once instead of comparing mismatched scopes.
- **Deterministic stratified round-robin selection (`AK10695`).** When `mutations.maxSites` caps eligible sites, `selectMutationSites` groups sites into strata ordered by `(filePath asc, region startLine asc)` (or top-level enclosing functions when no diff regions exist) and selects round-robin across strata rather than truncating with `slice(0, maxSites)`. Site IDs and cache manifest keys stay byte-identical. Additive `mutationSelection.selected` (per-site `stratum`) and `mutationSelection.strata` (`{ total, sampled }`) record coverage breadth, and an `unsampled-mutation-strata` analysis warning surfaces whenever `sampled < total`.

## Verification

Covered by `test/unified-diff-parse.test.mjs`, `test/changed-region-consumers.test.mjs`, `test/stratified-mutation-selection.test.mjs`, `test/native-selection-targeting.test.mjs`, `test/evidence-model.test.mjs`, `test/complex-ts-monorepo-fixture.test.mjs`, `test/invariants.test.mjs`, `test/ts-mutate.test.mjs`, and `test/packaging.test.mjs`.
