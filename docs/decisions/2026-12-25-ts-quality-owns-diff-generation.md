---
summary: "AK10712: ts-quality, not consumer wrappers, generates the changed-scope diff from a git range with pinned git flags, and refuses when the checked-out source is not the end of that range."
read_when:
  - "When adding or changing changeSet inputs, diff generation, or diff-source agreement checks"
  - "When a consumer wrapper generates a diff for ts-quality"
type: "decision"
---

# ts-quality owns changed-scope diff generation

## Decision

Operator decision of 2026-12-25 (AK10712): **ts-quality owns diff generation.** A new additive config input `changeSet.gitRange` lets ts-quality run git itself. Consumer wrappers stop composing diffs and pass a range instead. Owner: ts-quality.

## Basis

Before this decision, three consumers built diffs three ways: obsidian-plugins layer-manager (`-U3`, later `-U0`, in `build/run-ts-quality.mjs`), test-capabilities (`-U0` plus synthetic hunks for untracked files, in `scripts/screening/ts-quality-common.sh`), and pi-extensions (no diff, files only). Each drift has produced wrong evidence:

- 2026-12-13: layer-manager's `-U3` diff turned a pure-deletion hunk into unchanged context lines, so all five mutants of one run hit off-change lines (AK10693, AK10713).
- 2026-12-14: test-capabilities concatenated a `base...HEAD` diff and a HEAD-to-worktree diff with different new-side coordinates (AK10715).
- 2026-12-24 (the trigger AK10712 waited for): layer-manager's wrapper accepted an explicit range `3dec2be7..91a5105c` while analyzing source eight commits newer (`50a3abe7`). ts-quality 0.9.0 raised `diff-source-mismatch` on about 20 hunks of `src/domain/treeBuilder.ts`, and the AK10714 validation run had mutated lines that were not part of that change (AK11221).

The diff format is part of ts-quality's evidence contract (`2026-12-13-added-line-changed-regions-and-stratified-selection.md`), so the component that interprets the diff should also produce it.

## Input contract

- `changeSet.gitRange: { base: string, head?: string }`, repo-relative to `--root`.
- ts-quality runs git with pinned settings: `-c core.quotePath=false -c color.ui=never -c diff.noprefix=false diff -U0 --no-ext-diff --no-color --src-prefix=a/ --dst-prefix=b/ --diff-filter=ACMR`, limited to the analyzed source patterns.
- Without `head`, the diff runs from `base` to the worktree, so committed and uncommitted edits share one coordinate system. With `head`, ts-quality refuses (fails closed, naming both commits) unless `head` resolves to the checked-out `HEAD` and the analyzed source files have no uncommitted changes.
- The generated patch digest, git version, and resolved commits are recorded in `run.json` so a run stays explainable and reproducible.
- `changeSet.diffFile` remains supported. Setting both `gitRange` and `diffFile` is a config error. `diff-source-mismatch` stays advisory for `diffFile`.
- Untracked new files: out of scope for the first slice; consumers keep listing them in `changeSet.files` until a later decision covers them.

## Rollback

`gitRange` is additive. Removing it from a consumer config returns that consumer to `changeSet.diffFile`; no artifact schema field is removed.

## Follow-up

Implementation is AK11680 (this decision task contains no code); it landed unreleased on main on 2026-12-25 and adds `diff.renames=true`, `diff.relative=false`, `--no-textconv`, `--diff-algorithm=myers` and `--inter-hunk-context=0` to the pinned settings, and drops `GIT_DIFF_OPTS`/`GIT_EXTERNAL_DIFF` from git's environment, so no user setting changes the patch. "Limited to the analyzed source patterns" is implemented by keeping only regions of analyzed source files (`sourcePatterns` minus `testPatterns`); the patch digest covers the whole patch. Consumer migrations (obsidian-plugins, test-capabilities) are separate tasks in their own repos once a release ships `gitRange`.
