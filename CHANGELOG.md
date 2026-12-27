---
summary: "Release history and notable shipped changes for ts-quality."
read_when:
  - "When reviewing what changed between releases"
  - "When preparing release notes or upgrade communication"
type: "reference"
---

# Changelog

## [Unreleased]

## [0.10.0] - 2026-12-27

### Added

- `changeSet.gitRange: { base, head? }` lets ts-quality generate the changed-scope diff itself with pinned git settings, instead of reading a diff that a consumer wrapper composed (AK11680; decision `docs/decisions/2026-12-25-ts-quality-owns-diff-generation.md`). Without `head` it diffs `base` against the worktree; with `head` it refuses unless `head` is the checked-out, clean `HEAD`. Only analyzed source files contribute regions. `run.json` `analysis.changeSource` records the resolved commits, git version, git arguments and patch digest (additive). Setting both `gitRange` and `diffFile` is a config error. `doctor` now counts a configured `diffFile` or `gitRange` as declared changed scope.

### Fixed

- Mutation test commands no longer leave processes running (AK11692). Before, a `mutations.timeoutMs` timeout signalled only the direct child, so `npm test` → vitest fork workers kept running after the mutant was recorded as a timeout and could exhaust host memory. On POSIX hosts each baseline and mutant run of `mutations.testCommand` now leads its own process group under a small supervisor that kills and awaits the whole group when the command ends, times out, or ts-quality is interrupted or killed. Outcomes, error kinds and cache keys are unchanged. `coverage.generateCommand` and execution-witness commands (`check`, `witness refresh`, `witness test`) run under the same supervisor (AK11770); their receipts are unchanged, except that a missing executable is reported as `spawn <cmd> ENOENT` instead of `spawnSync <cmd> ENOENT`.

## [0.9.0] - 2026-12-14

### Breaking Changes

**Regenerate evidence:** Follow the [0.9.0 migration map](docs/releases/migrations/v0.9.0.md). Refresh the diff and run `check` with a new run id to regenerate changed regions, changed-function attribution, mutation selection and verdicts. Repeat `mutations preview` for any saved selection. Start a new trend series with the first 0.9.0 packet. Reprojecting an old report cannot update its evidence.

Decision: [`docs/decisions/2026-12-13-added-line-changed-regions-and-stratified-selection.md`](docs/decisions/2026-12-13-added-line-changed-regions-and-stratified-selection.md).

- Unified diff parsing (`changeSet.diffFile`) now treats **changed lines as added/modified new-side lines** rather than full `@@` hunk ranges. Unchanged context lines are excluded, pure deletions emit empty-interval `kind: "deletion"` anchors (`startLine = anchor + 1, endLine = anchor`), and rename-only/mode-only entries emit zero-line `kind: "metadata"` regions. `trend` includes region `kind` in its hunk signature, so expect a one-time `changed hunk scope differs` at the upgrade when the region kinds or spans change.
- Budgeted mutation selection (`mutations.maxSites`) now uses deterministic stratified round-robin across `(filePath asc, region startLine asc)` (or top-level functions when no diff regions exist) instead of lexical prefix truncation (`slice(0, maxSites)`). Site IDs and cache keys stay byte-identical; post-upgrade budgeted runs may execute previously-starved later hunks on first run.

### Added

- `check` now reports `diff-source-mismatch` in `analysisWarnings` when added lines in `changeSet.diffFile` disagree with the analyzed source. The warning identifies the file, hunk and first mismatching new-side line. It does not change policy or relocate changed regions.

- `mutationSelection` in `run.json` gains additive `selected` (per-site `stratum`) and `strata: { total, sampled }`. When `maxSites` samples fewer strata than exist, `mutations preview`, `check`, `explain`, and `report` emit an `unsampled-mutation-strata` analysis warning.

### Fixed

- Deletion-only and metadata-only changed regions no longer trigger `mutation-missing` or a missing mutation score under constitutional risk rules. `check`, `explain` and `report` show **Mutation: not applicable**, not a measured success. The additive `verdict.mutationEvidence` field distinguishes `not-applicable`, `missing` and `measured`. A single added line restores normal pressure. [Decision and compatibility](docs/decisions/2026-12-14-mutation-applicability.md).
- Capped mutation selection orders paths by UTF-16 code unit rather than host locale and separates same-line functions by source offset. Treat `stratum` as an opaque label.
- `parseUnifiedDiff` now tracks hunk-body old/new line counts so header-like content (even `--- count;` and `+++ count;` at the start of a hunk) stays in the correct file, `+++ /dev/null` resets the active file so deleted-file hunks are never attributed to the previous file, `-U0` `+N,0` deletions do not leak line `N`, trailing TABs on paths with spaces are trimmed, C-escaped quoted UTF-8 paths are decoded, `\ No newline at end of file` markers and CRLF line endings are handled, and `crap4ts` / `ts-mutate` / `invariants` handle deletion-only and metadata-only regions without widening to whole-file scope.

## [0.8.0] - 2026-10-10

### Breaking Changes

Migration map: [`docs/releases/migrations/v0.8.0.md`](docs/releases/migrations/v0.8.0.md), which links the per-topic maps. Decision: [`docs/decisions/2026-10-06-legacy-quality-native-correctness.md`](docs/decisions/2026-10-06-legacy-quality-native-correctness.md).

- A mutation test process killed by a signal is now an `error` result (`errorKind: "signal"`) instead of a killed mutant, and error outcomes are no longer cached. The mutation runtime version moved to 9, so results cached by earlier versions are re-run once. See [`docs/releases/migrations/native-selection.md`](docs/releases/migrations/native-selection.md).
- CRAP symbols, complexity, coverage percentages and mutation site sets can change for unchanged code. Constructors and accessors gain entries, ambient/abstract/overload signatures lose them, assigned arrows and function expressions are named after their binding instead of `<anonymous@line>`, complexity counts only a function's own body, and coverage is measured over LCOV-instrumented lines. Re-run `check` with a new run id before comparing scores.

### Added

- Explicit mutation targets (`check --mutation-targets` or config `mutations.targets`: `file:`, `span:`, `symbol:`, `site:`) resolved against current source; a symbol target never mutates nested or neighboring functions, and `check` refuses unresolved command-line targets before reserving the run id or running any command (configured targets: before witnesses and mutants).
- `ts-quality navigate [--json]`: a derived, read-only blocking summary and action queue (evidence invalidity, governance, legitimacy, survivors, coverage/witness gaps, policy burden) with inert argv experiments; the protected `primaryAction` is reported unchanged. `--intervention-from`/`--intervention-tests` report per-site lineage ("observed survivor before; observed kill after declared test edit") only under an otherwise unchanged context, and `--git-horizon` adds Git facts that are not evidence. `run.json` gains additive `mutationContext`.
- `ts-quality index write|inspect`: a package artifact-reference index. It records the discovered packages, the runs holding evidence for them and the digests of their canonical packet files, plus an exact `upload.paths` list. It copies no verdict and claims no executed coverage. `inspect` reports fresh, changed or missing references, source drift, enumeration changes and findings per package, and refuses unknown schemas, paths outside the root and symbolic links. CI uploads an index built with the installed tarball and reads it back in a separate job. Repo scripts add offline release diagnostics (`npm run release:diagnostics`, never release permission) and a summary that keeps quality, verification and release facts separate, with a compare limited to comparable sections (`npm run repo:summary`, `npm run repo:summary:compare`). See [`docs/releases/migrations/native-package-index.md`](docs/releases/migrations/native-package-index.md) and the legacy crosswalk [`docs/adoption/legacy-parity/native-s4-crosswalk.md`](docs/adoption/legacy-parity/native-s4-crosswalk.md).
- `ts-quality mutations preview [--json]`: an inert preview of the sites `check` would mutate, with every exclusion reason. It runs no command and writes nothing.
- `run.json` `mutationSelection` ledger (discovered, eligible, selected, excluded with reasons, executed, cached, unobserved, `complete`), result `origin` and `errorKind`, and an optional `mutations.maxDurationMs` time budget whose unrun sites are blocking `budget` errors, never clean.
- Mutation testing adds the remaining valid legacy probes: `*`→`/`, loose `==`↔`!=`, `++`↔`--`, numeric `0`↔`1` and condition inversion in `if`, `?:`, `while`, `do` and `for`. Every operator fixture of the legacy parity corpus now yields the legacy spans and replacements (`test/legacy-quality-catalog.test.mjs`).
- `complexity[].coverageStatus` names why a function's coverage is unknown (`missing`, `ambiguous`, `malformed`, `mismatched`, `not-instrumented`) or `measured`; `coverage[].malformedLines` counts unreadable LCOV `DA:` records (the file's `pct` is then 0), and `coverage[].functionHits` keeps `FN`/`FNDA` entry hits so an empty-bodied function under istanbul LCOV is measured rather than unknown. A changed function with unknown coverage adds a verdict warning, and the CRAP report, budget finding and PR summary label it as unknown instead of 0%.

### Changed

- `ts-quality retention` lists `.ts-quality/package-index.json` as a generated artifact to keep out of commits.

### Fixed

- Recorded mutation output (a failing baseline, a mutation-workspace baseline, killed and errored mutants) keeps both its start and its end, up to about 800 characters with the middle marked `…`. It used to keep only the first 280 characters, which cut off the failing test's name that test runners print last.
- An interrupted `check` no longer leaves a visible partial run packet or a torn `latest.json`: the packet is staged hidden, recorded in `publication.json` and published with one rename, and readers refuse published packets with missing files. Earlier packets without a publication record stay readable.
- Type aliases, interfaces, type parameters, `declare` declarations and `.d.ts` files no longer yield mutation sites, and a replacement that would lex together with a neighboring character (`a */* c */ b`) is skipped instead of running a different mutant.
- Repeated LCOV records for one file merge instead of producing separate coverage entries, and a function whose lines have no LCOV entries is reported as `not-instrumented` instead of a measured 0%.
- Equal-CRAP hotspots are ordered by file and line instead of input order.

## [0.7.0] - 2026-10-06

### Breaking Changes

Migration map for agents and operators: [`docs/releases/migrations/v0.7.0.md`](docs/releases/migrations/v0.7.0.md).

- Execution witness records without additive content/execution `binding` no longer grant execution-backed support. Regenerate legacy witnesses with `witness test`/`witness refresh`; current failures veto matching passes regardless of timestamp. See `docs/releases/migrations/content-bound-witnesses.md`.

- New checks no longer overwrite an occupied run id. IDs are reserved before commands execute, including concurrent attempts, and failed/interrupted reservations remain unavailable. Use a new run id for each check and bind later projections/approvals to that run; never recheck a signed/approved id to refresh it.
- Runs now carry additive `changedFileDigests` for every declared changed path (including tests, config, excluded files and missing paths). Legacy packets still project source digests from `files`, but a changed path without a recorded digest is reported as `sha256:unrecorded` drift and cannot authorize silently. Regenerate such evidence with a new id. See `docs/decisions/2026-10-03-immutable-run-identity-and-complete-scope-drift.md`.

### Added

- Installed-tarball compatibility proof now replays historical and real Kinetic/TSX/Jest/Bun packets across report/explain/plan/govern/authorize, preserving bytes, optional/future fields and schema/drift denials. Standalone smoke rejects skipped/empty corpora; this is compatibility proof, not target acceptance or scale reproduction.

- Added `init --preset jest`, which writes Jest coverage (LCOV) and in-band mutation commands through the repository's package manager.
- Added a real third-party Jest + @swc/jest + Yarn 4 target-shape adoption capture from `appmap-node`, with run-artifact compatibility coverage.
- Added a real Bun-runner ESM service capture from `semantic-code-intelligence` and a reproducible full-scope Bun proof: an offline, pinned replay over 176 source files on Node 26 with this release's package (`test/bun-scale-proof.test.mjs`). It is a new proof, not a recovery of the historical roughly 170-source run (Node 22, npm `0.6.0`), and not accepted target adoption.

### Changed

- Routine `handoff:sync` now checks/exports AK-native direction read-only; it no longer performs legacy markdown import. The product posture now distinguishes current source, public release records, scratch pilots and accepted adoption horizons.
- CI integration guidance enforces projected verdict/governance/drift and exact-run authorization outcomes with executable artifact assertions. A zero CLI exit is command completion, not approval.
- Witness records and receipt sidecars now bind declared source/test digests, package/lock/tsconfig inputs, command/timeout, selected execution environment and runtime. Evaluation rejects stale/malformed bindings and current contradictions; commands that alter bound inputs cannot mint a pass.
- `doctor` reads repo-local shell wrappers that package scripts invoke (read-only, contained to the repository, bounded size) to find the real test runner, including Bun, and judges coverage scripts by whether they write LCOV: a script that demonstrably writes none is reported as `coverage-script-without-lcov` instead of being recommended. When the test script is a wrapper, the recommended coverage command invokes the runner directly.
- `doctor` recommends an LCOV coverage command for the repository's own test runner (Jest or Vitest) and warns with `mutation-test-runner-mismatch` when `mutations.testCommand` runs a different runner than the repository test script.

### Fixed

- Prevented approvals transferring to replacement evidence through reused run ids, and prevented changed config/test/excluded paths from escaping downstream drift denial. Added concurrency, byte-preservation, legacy and malformed-snapshot regressions; updated signing/packaging proof to reproject post-check attestations rather than overwrite a run.
- Mutation testing runs the unmutated test command once inside the mutation workspace before scoring. If it fails there (missing install state, excluded files, absolute paths), the run fails closed as a baseline failure instead of counting every mutant as killed. This also covers repositories whose `node_modules` is a symlink, which now resolves inside mutant workspaces; previously such a repository could receive a false `pass`.
- Source discovery excludes files matching `testPatterns`, so tests colocated under a source root (for example `src/__tests__/`) are no longer treated as source code.
- Source and test discovery skip hidden directories such as `.next`, `.cache`, or generated `.ontology/snapshots` copies unless a pattern names that directory explicitly, so snapshot copies are no longer treated as the repository's tests or suggested as files to edit.

## [0.6.0] - 2026-09-25

### Breaking Changes

Migration map for agents and operators: [`docs/releases/migrations/v0.6.0.md`](docs/releases/migrations/v0.6.0.md).

- Raised the supported Node.js floor from `>=20` to `>=22` (`engines.node`). Node 20 reached end of life on 2026-04-30. CI now verifies Node 22, 24, and 26.
- Licensing: this is the first npm release under the repository `LICENSE` as amended on 2026-05-17, which is the MIT License with an added rider that grants no rights to the restricted parties it names. The package manifests now declare `"license": "SEE LICENSE IN LICENSE"` instead of `"MIT"`, so npm and license scanners no longer present the terms as plain MIT. Read `LICENSE` before depending on this version.

### Added

- Added a real pnpm-workspace React TSX + Vitest/jsdom target-shape adoption capture from `workspace-platform`, with run-artifact compatibility coverage for `report`, `explain`, `plan`, `govern`, and run-bound `authorize` projections.
- Added `repo-loop-validation-v1` loop commands (`npm run loop-doctor`, `loop-verify-fast`, `loop-impact-plan`, `loop-impact-run`, `loop-impact-wide`, `loop-landing-check`) for contributors and agent loops working on this repository.

### Changed

- `doctor` now suggests commands for the package manager a repository declares (`packageManager`, falling back to lockfile detection, then npm).
- `doctor` warns with `changed-outside-source-patterns` when changed source-code files fall outside `sourcePatterns`, because `check` cannot attribute coverage, complexity, or mutation evidence to them. Tests, docs, and manifests are not flagged.
- Focused-test alignment now also recognizes tests that import the changed file through its workspace package name (for example `@scope/pkg` resolved by pnpm or tsconfig `paths`), matching exact package names or subpaths from raw import specifiers.

### Fixed

- Mutation testing no longer reports false kills on strict pnpm workspaces: mutant workspaces now resolve package-local `node_modules`, where mutants previously died on `Cannot find module` and could turn an untested change into a passing verdict.
- Mutation testing no longer reports false survivors for tests that reach a sibling workspace package through a workspace link: those links now resolve to the mutated copy instead of the unmutated original. Cached mutation results from earlier versions are invalidated.
- The evidence coverage basis now counts only LCOV records for the run's source files, matched the same way coverage analysis matches them (exact path or unique suffix). Test-file records, which Node 20's built-in coverage emits, no longer inflate it, and the next-evidence action agrees with the basis when only test files have coverage.
- `doctor` no longer recommends destructive or cleanup scripts (for example a `clean` script running `rimraf coverage`) as coverage commands, and no longer recommends `pre`/`post` lifecycle or cleanup scripts as the focused test command.
- Coverage-generation and execution-witness command failures are escaped once at the CLI error boundary instead of twice.
- Attestation subject digests are compared in constant time.

### Agent migration notes

- Follow [`docs/releases/migrations/v0.6.0.md`](docs/releases/migrations/v0.6.0.md). Agents must run on Node.js 22 or newer. Re-run `check` for runs whose mutation evidence came from pnpm or other workspace layouts with package-local `node_modules`; earlier kill counts there may be inflated or deflated. Treat the `LICENSE` terms, not the former `MIT` manifest field, as authoritative.

## [0.5.1] - 2026-05-08

### Breaking Changes

- None.

### Added

- Added `ts-quality --version` as a protected first-contact CLI surface and included it in public CLI contract, packaging smoke, README, and public-contract verification.
- Added a real ESM TypeScript/Vitest target-shape adoption capture from `kinetic-caption-studio`, with run-artifact compatibility coverage for `report`, `explain`, `plan`, `govern`, and run-bound `authorize` projections.
- Added executable negative-path governance and authorization proof for boundary violations, wrong-run authorization artifacts, insufficient grants, and older-run attestations.
- Added a Software Trust Remediation Corridor proof tying an adversarial finding through AK task, remediation, dogfood, verification, and committed evidence.

### Changed

- Hardened public CLI contract verification so byte-level public contract checks consume raw stdout instead of globally trimmed command output.
- Clarified real target-shape authorization evidence so projection compatibility is not mistaken for automation approval when the captured control plane has no matching grant.

### Fixed

- Fixed public `--version` contract validation to require an exact bare semver line with a trailing newline, matching the documented public contract.
- Fixed the real target-shape compatibility test so `authorize` assertions include the expected denial outcome and reason rather than only checking run-bound evidence context.

### Agent migration notes

- No breaking migration is required. Agents and release verifiers should treat `ts-quality --version` as part of the public discovery contract, preserve raw stdout for byte-level public CLI checks, and continue distinguishing run-bound authorization projection from automation approval.

## [0.5.0] - 2026-04-30

### Added

- Added `ts-quality adopt --from-run <run-dir-or-run.json>` to turn temporary pilot runs into repo-local reusable setup by copying missing config, control-plane, witness, and trusted public-key files while omitting generated run artifacts, latest pointers, mutation manifests, coverage output, witness receipt sidecars, and private keys.
- Added `ts-quality retention [--config <file>] [--machine]` with human-readable output and the compact `TSQ_RETENTION_PLAN_V1` protocol so agents can distinguish commit-worthy adoption assets from ephemeral/generated/sensitive artifacts.
- Added a documented external `dep-diet` dogfood run proving the post-adoption flow across `doctor --machine`, `retention --machine`, focused witness generation, `check`, `report`, and `explain`.

### Changed

- Enriched adoption docs, public contract notes, and the CLI command manifest so `adopt` and `retention` are visible as first-class setup/adoption surfaces.
- Tightened mutation survivor closure guidance and fixture coverage so masked behavior deltas, sidecar sufficiency, and next-evidence artifact compatibility stay regression-tested.

### Fixed

- Hardened mutation workspace fingerprinting so symlinked excluded directories such as `node_modules` are skipped before digesting, avoiding `EISDIR` failures in package-manager or temp-copy dogfood setups.
- Improved installed-package compatibility tests for older `nextEvidenceAction` packets and future additive run fields.

### Agent migration notes

- No breaking migration is required. Agents adopting `ts-quality` should prefer `doctor --machine` before setup, use `adopt --from-run` when converting a pilot run into repo assets, and run `retention --machine` before deciding which generated artifacts to commit or ignore.

## [0.4.2] - 2026-04-30

### Changed

- Hardened `release:prepare --apply` so local release prep refreshes `VERIFICATION.md` / `verification/verification.log`, includes verification artifacts in the generated release commit file list, and prints a post-commit `verify:ci` gate before tagging.

### Fixed

- Made breaking-release migration maps an enforced release-note contract: breaking releases must have `docs/releases/migrations/v<version>.md`, and both changelog and release notes must link to it for AI/operator resolution guidance.

## [0.4.1] - 2026-04-30

### Added

- Added `docs/releases/migrations/v0.4.0.md` as the AI-agent migration playbook for resolving the `0.4.0` `nextEvidenceAction` contract change.
- Documented AX (Agent Experience) terminology: `--json` is structured AX for deterministic parsers and programmatic agents, while `--compact` is compact AX for token-sensitive harnessed LLMs; AX should not be treated as JSON-only.

### Changed

- Updated the release workflow so future breaking releases keep the breaking-change statement in `CHANGELOG.md` and put AI/operator resolution steps in `docs/releases/migrations/v<version>.md`.

### Fixed

- Kept evergreen LLM/operator docs focused on the current contract by moving version-specific migration guidance into release-scoped migration docs.

## [0.4.0] - 2026-04-30

### Breaking Changes

- Replaced the old compatibility-oriented `nextEvidenceAction` summary fields (`remainingBlocker`, `bestNextAction`, `coverageStatus`, `witnessStatus`, `mutationStatus`, `governanceStatus`, and top-level `artifactPaths`) with the alpha evidence-closure contract: consumers must read `nextEvidenceAction.primaryAction` and `nextEvidenceAction.evidenceBasis` instead. See the versioned [v0.4.0 migration map](docs/releases/migrations/v0.4.0.md) for field-by-field upgrade guidance.

### Added

- Added a canonical actionable evidence-closure contract to `nextEvidenceAction`, including one prioritized `primaryAction`, compact evidence-basis facts, completion criteria, focused commands when available, and richer `check`/report/explain projections for LLM and operator follow-up.
- Added LLM/AK closure projections through `next-evidence-action.prompt.md` and `next-evidence-action.ak-task.json`, plus survivor grouping, likely test edit targets, non-blocking evidence signals, and expected confidence-lift hints.

## [0.3.1] - 2026-04-29

### Fixed

- Fixed the public release verifier's compact doctor parser so prose fields containing `=` (for example `NODE_OPTIONS=--enable-source-maps`) do not fail an otherwise valid `doctor --machine` protocol packet.

## [0.3.0] - 2026-04-29

### Added

- Added `docs/public-contract.md` as the 0.3 public contract baseline for protected CLI discovery, compact doctor diagnostics, manual witness semantics, run-artifact projection compatibility, and release-note migration expectations.

### Changed

- Expanded staged-package run-artifact compatibility proof from a single legacy projection check into a matrix covering legacy missing additive fields, unknown future optional fields, and fail-closed malformed/unsupported control-plane snapshots.
- Formalized compact `doctor --machine` protocol v1 as LF-delimited, TAB-field records with `key=value` fields and repeated `command_arg=` argv items for command recommendations.
- Extended the public/manual witness contract fixture into a minimum adoption story: `doctor --machine` setup packet, manual witness artifact, `check`, and `report`/`explain` by run id.
- Updated the README and product posture to frame the `0.3.x` line around public contract baseline hardening rather than new feature breadth.

## [0.2.3] - 2026-04-29

### Added

- Added staged-package and public `npx` release verification for the manual `witness test` -> `check` path, requiring execution-backed scenario support without duplicated scenario auto-run config.
- Added installed-package artifact compatibility proof for legacy `0.1.0` run artifacts without additive `0.2.x` fields, covering report, explain, plan, govern, and authorize projections.

## [0.2.2] - 2026-04-29

### Fixed

- Made manually-created `.ts-quality/witnesses/**/*.json` pass witnesses first-class `check` evidence when they match invariant id, scenario id, and impacted source scope, aligning the README first-witness habit with invariant evaluation without requiring duplicated scenario auto-run config.

## [0.2.1] - 2026-04-29

### Added

- Added `ts-quality doctor --machine` as a compact line protocol for harnessed LLMs and agents, keeping first-contact adoption diagnostics token-light while preserving existing `--json` surfaces for CI-style JSON projections.

### Fixed

- Fixed release verification so future public package checks require exact top-level help, `doctor --help` exposure of `--machine`, and the compact `doctor --machine` protocol through one shared public CLI contract verifier, preventing docs or adoption plans from claiming a CLI path that the published tarball does not expose.
- Fixed `doctor --machine` recommendation lines to include repeated compact `command_arg=` fields when the diagnostic model has a command, reducing fragile prose parsing and comma-splitting ambiguity for harnessed agents.
- Fixed doctor script ranking so scripts named for tests or coverage outrank unrelated scripts whose command bodies merely mention test files, and generic Node test scripts no longer receive a Jest-specific `--runInBand` suffix.

## [0.2.0] - 2026-04-28

### Breaking Changes

- Run artifacts now declare schema version `0.2.0` instead of `0.1.0`. Agents, parsers, fixtures, dashboards, and prompts that hard-code `run.version === "0.1.0"` must accept `0.2.0` and tolerate the new additive fields (`coverageGeneration`, `analysisWarnings`, `mutationRemediation`, `verdict.confidenceBreakdown`, and `nextEvidenceAction`).

### Added

- Added configured LCOV generation during `check`: when `coverage.lcovPath` is missing and `coverage.generateCommand` is configured, `ts-quality` runs the command, fails closed on generation errors, consumes the generated LCOV, and records a `coverageGeneration` receipt.
- Added coverage-generation sidecar artifacts (`coverage-generation.json` / `coverage-generation.txt`) whenever configured LCOV generation is attempted.
- Added residual-pressure-specific verdict reasons for execution-backed invariants so post-witness failures name remaining blockers such as mutation pressure instead of asking for stronger test evidence or failure-path coverage.
- Added actionable surviving-mutant remediation fields and `mutation-remediation.json` so survivors include file, site id, span, original/replacement snippets, command, and assertion hints when available.
- Added built-output LCOV warnings when changed `src/**/*.ts(x)` files are missing source coverage but LCOV covers `dist/**`, `lib/**`, `build/**`, or configured runtime mirror roots.
- Added deterministic merge-confidence breakdowns and `next-evidence-action.json` / `.txt` artifacts that summarize the remaining blocker and best next evidence action.
- Added read-only `ts-quality doctor` adoption diagnostics plus `init --preset node-test`, `init --preset node-test-ts-dist`, and `init --preset vitest` starter config presets.

### Changed

- Bumped the run artifact schema version to `0.2.0` for the new additive coverage-generation, mutation-remediation, analysis-warning, confidence-breakdown, and next-evidence-action surfaces.
- `check` now creates the parent directory for `coverage.lcovPath` before running configured `coverage.generateCommand`.
- Clarified first-witness proof-command selection in CLI help, README quickstart, and invariant/config references so target-repo operators choose module-level proof commands or repo-local npm scripts before falling back to broad repo-global tests.

## [0.1.7] - 2026-04-28

### Added

- Added first-witness guidance to the top-level CLI help, `witness test --help`, and README quickstart so fresh operators can move from a bounded review to one focused execution witness without reading internals end to end.
- Added regression coverage asserting `report.json` and `report --json` preserve the selected `run.json` fields exactly, with only additive `decisionContext` metadata layered on top.

### Changed

- Updated the product posture snapshot now that `0.1.6` is public, narrowing the next production-readiness proof to real outside-repo first-witness adoption.

### Fixed

- Ignored the Pi subagent self-memory file that can be produced by local harness state.
- Fixed release publication verification so both GitHub Actions and local release verification retry fresh public npm visibility separately from `npx -p ts-quality@<version> ts-quality --help` installability after npm publish, report which stage exhausted, and keep attaching the proven tarball to the GitHub Release once npm publish succeeds.

## [0.1.6] - 2026-04-28

### Added

- Added first-user CLI help guidance that turns `ts-quality --help` and command-specific help into a bounded-review trust contract, including explicit changed-scope preconditions, `--run-id` habits, prerequisite coverage guidance, and the authoritative run artifact locations.

### Changed

- Updated the product posture snapshot to reflect representative installed-package review/governance/legitimacy proof, production-clean packaged README staging, and first-user CLI help, narrowing the next product-readiness gap to first-witness adoption.

### Fixed

- Fixed public release verification so freshly published `ts-quality` versions can be checked immediately without changing the maintainer's global npm `min-release-age` policy.
- Fixed public README/package presentation by removing stale README version branding, making the first quickstart published-package-first, and making the staged package README fail closed on frontmatter or versioned headings.

## [0.1.5] - 2026-04-27

### Changed

- Aligned npm Trusted Publishing with the project-standard publisher tuple: workflow filename `publish.yml` and GitHub Actions environment `npm-publish`.

## [0.1.4] - 2026-04-27

### Fixed

- Fixed `release:github` to use the release notes `## Title` as the GitHub Release title and publish only the `## Release body` content, keeping the public release page aligned with the curated release draft.
- Fixed the release workflow's Trusted Publishing runtime by moving the publish job to Node `24` and asserting npm `>=11.5.1` plus GitHub OIDC request variables before publish.

### Changed

- Clarified release workflow and npm publishing docs with the exact npm trusted-publisher tuple: GitHub owner `tryingET`, repository `ts-quality`, workflow filename `release.yml`, and no environment unless one is intentionally configured on both GitHub and npm.

## [0.1.3] - 2026-04-27

### Added

- Added `docs/harnessed-llm-operator-guide.md` as the repo-local operating guide for AI agents working inside `ts-quality`, including read order, validation choices, artifact boundaries, and improvement/removal candidates.
- Added `docs/adoption/minimal-external-walkthrough.md` and `docs/cli-command-manifest.json` so target-repo adoption has a tiny one-slice example and harnesses can inspect CLI command reads/writes/options without scraping help text.

### Changed

- Clarified brownfield vs greenfield adoption guidance with explicit guide routing, one-slice rollout/bootstrap loops, truthful evidence-status closure, and catalog registration only after repo-local truth is stable.
- Adjusted the GitHub Release publishing workflow so the release job does not configure `actions/setup-node` with `registry-url`, avoiding registry auth-token configuration in the Trusted Publishing/OIDC publish path.

## [0.1.1] - 2026-04-27

- Policy: `ts-quality` is alpha, so breaking changes are allowed before 1.0 when they improve deterministic evidence, safety, trust-boundary correctness, or contract clarity. Intentional breaks must still be documented in the changelog and affected docs.
- Changed release authority: GitHub Release is now the single release intent, and `.github/workflows/release.yml` publishes the staged package to npm through Trusted Publishing/OIDC after re-running deterministic release proof.
- Added local release orchestration scripts for planning, preparing, creating GitHub Releases, and verifying public npm/GitHub release state without making local `npm publish` the operator path.
- BREAKING: config and repo-local support modules (`ts-quality.config.*`, `.ts-quality/invariants.*`, `.ts-quality/constitution.*`, `.ts-quality/agents.*`, and similar loaded data files) are now parsed as **data-only modules** instead of being executed as project code. Literal exports remain supported, including computed property names backed by top-level `const` bindings, but function calls, runtime property access, and imperative module bodies are rejected.
- Added configurable mutation runtime mirror roots and nested-tsconfig-aware governance import resolution so built-output tests and common monorepo alias layouts stay inside the same repo-contract semantics.
- Hardened runtime mirrors so TS/TSX mutations are transpiled into configured built-runtime roots instead of only copying JS sources.
- Added `ts-quality materialize`, which exports config/support modules into canonical runtime JSON under `.ts-quality/materialized/` so later runs can execute from boring generated artifacts.
- Reserved a dedicated `.ts-quality/materialized/inputs/` subtree for copied user inputs such as diff files so materialization cannot overwrite canonical generated artifacts.
- Fixed glob semantics so patterns like `src/**/*.js` and `tests/**/*.mjs` match files directly under `src/` and `tests/`.
- Added `.mjs`/`.cjs` support across source discovery, mutation defaults, config loading, config discovery, and governance import resolution.
- Tightened invariant evidence so only focused tests aligned to impacted files or explicit `requiredTestPatterns` count toward support.
- Added regression tests for `.mjs` config loading, extension-aware source discovery, and focused invariant evidence.
- Clarified docs around deterministic scope, coverage prerequisites, and focused test evidence.
- Added explicit/inferred/missing provenance modes to invariant evidence sub-signals and rendered report/explain output.
- Hardened repo-local trust boundaries so configured attestation/key paths and other config-driven artifact paths reject `--root` escapes, including symlink escapes.
- Hardened the preflight analysis lane so `coverage.lcovPath`, `changeSet.files`, CLI `--changed` overrides, and `mutations.runtimeMirrorRoots` are canonicalized to repo-local paths before execution and rejected when they escape `--root`.
- Expanded governance boundary detection to catch dynamic `import(...)` calls in addition to static imports and `require(...)`, including no-substitution template-literal specifiers such as ``import(`../identity/store`)``; boundary-scoped files now also fail closed on non-literal dynamic import/require expressions when the target cannot be statically proven safe.
- Extended runtime mirror mapping so built-output mutation runs also mirror root-level sources into configured runtime roots such as `dist/index.js`.
- Added additive analysis-context and mutation-baseline receipts to run artifacts, exact diff-hunk narrowing inside changed files, deterministic mutation execution fingerprints, explicit blocking for invalid mutation baselines, exact run-id binding for approval rules, ownership-rule enforcement, deeper package attribution, override-scope revalidation, and safe run-id validation to prevent artifact-path traversal.
- Added a schema-versioned run-bound `controlPlane` snapshot to `run.json` so downstream `plan` / `govern` / `authorize` projections stay anchored to the reviewed config, policy, constitution, and agent-grant layer instead of live repo edits; these commands now reject unsupported or malformed snapshot schemas (including wrong schemaVersion types, malformed constitution/agent entries, and out-of-range policy thresholds), fall back for legacy pre-snapshot runs, and fail closed when the snapped config / constitution / agents drift after `check`.
- Clarified downstream review semantics: `run.json` stays the immutable check-time bundle, `report.json` / `report --json` now expose additive `decisionContext` metadata (`projection`, `drift`), and `explain` / `report` now use the same projected run context and snapshot validation path as `plan` / `govern` / `authorize` instead of echoing stale persisted decision fields.
- Tightened invariant semantics so lexical-only matches are now reported as `lexically-supported` instead of `supported`, added additive `evidenceSemantics` metadata plus optional execution-witness signals/files to invariant summaries, and introduced explicit scenario `executionWitnessPatterns` so the plain `supported` label is reserved for execution-backed witness artifacts that bind to the impacted source scope.
- Added `ts-quality witness test`, which runs a caller-supplied deterministic proof command, sanitizes nested test-runner recursion context, and writes a scoped execution witness artifact under a repo-local path so operators can generate execution-backed invariant witnesses without hand-authoring JSON. Invariant scenarios can now also declare that witness command/output directly so `ts-quality check` auto-generates witnesses for impacted scenarios before evaluating invariant support.
- Hardened trend semantics so `check` and `trend` only compare against the nearest earlier comparable run. Trend now fails closed when changed scope or invariant/policy/constitution baseline differs instead of emitting misleading deltas across unrelated runs.
- Hardened amendment semantics so invalid action values, duplicate constitution rule ids, and replace/remove operations targeting missing rules are denied instead of silently succeeding or being ignored.
- Hardened attestation signing and verification behind one shared render-safe contract: signer-side run metadata must now agree with the signed subject path, zero-width/BOM/invisible Unicode format characters are rejected alongside control and bidi spoofing characters, symlinked subjects that resolve outside `--root` are rejected during signing and verification, signing now reports missing repo-local subjects accurately, command-specific CLI option parsing rejects unknown, missing-value, or irrelevant flags instead of silently swallowing them, signed subject digests bind to exact file bytes instead of UTF-8-decoded text views, verification resolves subject-boundary failures before missing-key noise, and forged-attestation tests now reuse production canonical signing bytes.
- Mutation evidence now fails closed when the evaluated scope produces no killed or surviving mutants: empty mutation pressure is reported as missing evidence instead of a perfect 1.0 score, governance reflects the same missing-evidence state, and mutation-cache fingerprints now hash the full sanitized execution environment instead of a small allowlist.
- BREAKING: `ts-quality check` now requires explicit changed scope from CLI `--changed`, `changeSet.files`, or a non-empty `changeSet.diffFile`. When no changed files or hunks are supplied, `check` fails closed instead of silently widening to all discovered source files; diff-only runs now derive exact changed files from diff hunks.
- Stabilized `verification/verification.log` by normalizing volatile duration output so `npm run verify` no longer dirties the working tree with timing-only churn.

## [0.1.0]

- Reset the public SemVer line to `0.1.0` so the first public release matches the repo's explicit alpha status instead of implying prior stable major generations.
- Added a root `ts-quality` CLI and unified config surface.
- Added a canonical evidence model and stable artifact storage under `.ts-quality/`.
- Added change-centric merge-confidence scoring with Markdown and JSON reporting.
- Added an invariant DSL and deterministic missing-test obligation generation.
- Added constitutional governance primitives, architectural boundary checks, and rollout planning.
- Added legitimacy primitives: agents, grants, proof-carrying change bundles, Ed25519 attestations, overrides, and amendments.
- Added tests, fixtures, examples, CI, verification scripts, and generated sample artifacts.
- Hardened CI dependency installation with cached `npm ci`, retry-on-timeout behavior, and a `verify:ci` path that avoids redundant reinstalls inside GitHub Actions.
