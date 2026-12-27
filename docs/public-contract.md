---
summary: "Current public contract for ts-quality alpha: stable operator paths, machine protocols, witness semantics, evidence-closure packets, and artifact compatibility expectations."
read_when:
  - "When preparing or reviewing a public release"
  - "When deciding whether a CLI, artifact, or machine-output change is breaking"
  - "When writing or validating current public artifact consumers"
type: "reference"
---

# Public Contract Baseline

This document names the public surfaces that `ts-quality` treats as protected in the current alpha line. It began as the `0.3.x` public contract baseline, and now also covers later protected additions such as the `0.4.x` evidence-closure packet and the `0.5.x` adoption-retention flow.

`ts-quality` is still alpha software, so future releases may change behavior when that improves deterministic evidence, safety, or contract clarity. The rule is not "never change". The rule is: changes to these surfaces must be intentional, documented in release notes, covered by staged/public verification where practical, and explained for downstream agents or parsers.

Package versions and artifact schema versions are related but independent. The npm package may be `0.5.x` while persisted run artifacts still declare an older run-artifact `version` such as `0.2.0` when the artifact schema has not changed. Consumers should branch on artifact fields/schema versions for machine parsing and use package release notes for migration context.

## Protected operator paths

The release path is GitHub-Release-authoritative:

1. prepare local release files with `npm run release:prepare -- --version <version> --apply`
2. commit and tag `v<version>`
3. create the GitHub Release
4. let `.github/workflows/publish.yml` publish through npm Trusted Publishing/OIDC
5. run `npm run release:verify-public -- --version <version>` after publication

Do not publish with local `npm publish`.

## Protected CLI discovery contract

Public release verification protects these first-contact commands:

```bash
ts-quality --version
ts-quality --help
ts-quality doctor --help
ts-quality doctor --machine --changed src/index.ts
```

`--version` must emit a bare semver line with no preamble.

The top-level help must begin with:

```text
ts-quality commands:
```

`doctor --help` must expose `--machine`.

`doctor --machine` must begin with:

```text
TSQ_DOCTOR_MACHINE_V1
```

## Agent-facing projection terminology

This repo uses explicit projection names rather than claiming an accepted shared `Agent Experience` or bare `AX` concept. No `core.AgentExperience` concept is admitted in the core ontology. Machine readability alone also does not make a passive parser, dashboard, or CI consumer agent-facing.

Current projection modes are described only by their concrete command contracts:

- supported command-specific `--json` modes provide structured JSON for deterministic parsers, CI systems, dashboards, and programmatic consumers;
- supported command-specific `--machine` modes provide versioned compact machine surfaces such as `doctor --machine` and `retention --machine`.

There is no current general `--compact` flag. Strict option validation rejects it unless a future command explicitly adopts it.

These are product-local interface descriptions, not ontology membership or a shared compatibility layer. Projections should derive from the same durable artifact contract. Durable truth stays in run artifacts such as `run.json`; compact outputs are token-efficient projections, not separate authority.

Compact doctor machine protocol v1 grammar:

- the first line is exactly `TSQ_DOCTOR_MACHINE_V1`
- records are LF-delimited; fields inside a record are TAB-delimited
- the first field is the record kind, for example `root`, `config`, `changed`, `files`, `scripts`, `coverage`, `mutation`, `risk`, or `recommend`
- key/value fields use `key=value`; consumers split on the first equals sign
- v1 values are token-light safe text: producers replace TAB/CR/LF with spaces and trim
- list-valued status fields may use comma-joined safe text when they are advisory
- command recommendations use repeated `command_arg=<argv item>` fields in order instead of comma-joined command strings; harnessed agents must not split command recommendations on commas

Compact retention machine protocol v1 grammar:

- the first line is exactly `TSQ_RETENTION_PLAN_V1`
- records are LF-delimited; fields inside a record are TAB-delimited
- `root\t<absolute-root>` names the inspected repo root
- `config\tok\tpath=<repo-relative-config>` means config loaded; `config\terror\tmessage=<safe text>` means config was absent or invalid
- `keep\t<status>\t<path>\treason=<safe text>` names reusable files or patterns to commit/review, such as config/control-plane/witness records and trusted public keys
- `ignore\t<status>\t<path>\treason=<safe text>` names generated, ephemeral, or sensitive files to keep out of commits unless deliberately snapshotting reviewed examples
- `warning\t<safe text>` records advisory retention risks
- values follow the same safe-text rule as doctor v1; status is usually `present`, `missing`, or `pattern`

## Protected manual witness contract

The public release verifier also protects the first manual witness path:

```bash
ts-quality witness test \
  --invariant <id> \
  --scenario <id> \
  --source-files <src> \
  --test-files <test> \
  --out .ts-quality/witnesses/<name>.json \
  -- <focused proof command>
ts-quality check --run-id <id>
```

A matching pass witness under `.ts-quality/witnesses/**/*.json` is first-class `check` evidence when all of these match:

- invariant id
- scenario id
- `status: "pass"`
- impacted source scope through repo-relative `sourceFiles`
- valid current content/execution `binding` as defined in `docs/invariant-dsl.md`
- no currently bound failure for that invariant/scenario/impacted source scope

Sibling `.receipt.json` sidecars are execution receipts, not witness records to consume as scenario support.

Safety contract (since 0.7.0): both record and receipt carry the same additive binding; current declared bytes and execution context must match. Legacy unbound records downgrade explicitly with rerun guidance; a current failure vetoes passes regardless of timestamps. The installed packaging/protected manual witness proof checks bindings and rejection after source drift. See `docs/releases/migrations/content-bound-witnesses.md`. These explicit bindings do not establish exhaustive dependency closure, authenticity against manual edits, accepted adoption or an overall approving verdict.

A successful manual witness upgrade must surface as:

- `evidenceSemantics: "execution-backed"`
- scenario `supportKind: "execution-witness"`
- `nextEvidenceAction.evidenceBasis.witness.status: "execution-backed"`

## Protected actionable evidence closure contract

Every `check` run emits one canonical `nextEvidenceAction` packet in `run.json` and `.ts-quality/runs/<run-id>/next-evidence-action.{json,txt}`. It also writes `.ts-quality/runs/<run-id>/next-evidence-action.prompt.md` for LLM handoff and `.ts-quality/runs/<run-id>/next-evidence-action.ak-task.json` as an AK-ready task manifest projection. This packet is the public next-step surface for humans and LLM agents; downstream operators should prefer it over scraping verdict prose.

The packet contains:

- exactly one `primaryAction` with `id`, `kind`, `title`, `rationale`, optional `expectedConfidenceLift`, `targetFiles`, `suggestedEditFiles`, `evidenceTargets`, `commands`, `artifactPaths`, `completionCriteria`, grouped/ordered `steps`, `groups`, additive `sidecarSufficiency`, and a `taskManifest`
- `evidenceBasis` with compact coverage, mutation, witness, governance, confidence, and `nonBlockingSignals` facts
- artifact links back to `run.json`, `report.md`, `explain.txt`, `govern.txt`, `check-summary.txt`, and optional remediation receipts

Protected `primaryAction.kind` values:

- `mutation-survivors` — surviving mutants remain; steps point at grouped survivor assertions and likely test edit files
- `mutation-baseline` — the baseline test command failed before mutation interpretation
- `mutation-missing` — no killed or surviving mutation evidence was measured
- `governance` — blocking governance findings remain
- `coverage` — LCOV coverage evidence is missing or failed to generate
- `witness` — execution-backed invariant witness evidence is missing
- `analysis-warning` — reserved for future source/dist or analysis-risk closure actions
- `none` — no blocking evidence action remains

For survivor-driven failures, `primaryAction.kind` is `mutation-survivors`, the action points to `mutation-remediation.json`, groups equivalent survivors, includes likely `suggestedEditFiles`, includes a focused rerun command when available, and publishes the same plan through the prompt and AK-task sidecar artifacts. Survivor steps also carry generalized assertion guidance: the affected symbol when known, the observable behavior delta, an assertion strategy, and a masking/observability note warning that obvious call paths may still pass when downstream guards, fallbacks, normalization, or serialization collapse original and mutated behavior.

`sidecarSufficiency` is an additive actionability rubric for humans and agents:

- `bounded` — the sidecar identifies the closure class and scope, but a maintainer or agent must still infer the repair path.
- `actionable` — the sidecar identifies the edit target, verification command, completion criteria, and behavior/observability guidance needed to perform a focused repair.
- `turnkey` — no blocking closure work remains, or the sidecar is complete enough to execute without interpretation.
- `misleading` — the sidecar selected a blocking action but failed to identify enough scope or steps to be safe to follow.

For mutation-survivor closure, `actionable` is the expected healthy state: concrete test code is still intentionally left to the repo operator or agent, but the sidecar must remove hidden source archaeology by naming the behavior delta and masking risk.

The compact `check` stdout and generated `check-summary.txt` must surface the same closure headline plus coverage and mutation basis, so a user can distinguish coverage percentage from merge confidence without opening `run.json` first.

## Artifact contract summary

`run.json` is the immutable check-time audit packet. Other generated JSON/text surfaces are projections or decision records that point back to the selected run rather than replacing it.

Since 0.7.0, `check` enforces that identity: it reserves an unused id before commands execute and refuses occupied/reserved ids. Reservations persist after failure/interruption; retry with a new id. Storage writes `run.json` exclusively rather than replacing bytes. Since 0.8.0, `check` builds the whole packet in a hidden `.ts-quality/runs/.<run-id>.staging-*` directory, writes `publication.json` (version `1`, the list of check-time files) last, and publishes it with one directory rename that never replaces an existing run; `latest.json` then moves by atomic rename. An interrupted check therefore leaves no visible packet under its id and a valid previous pointer; the id stays reserved. Readers fail closed on a published packet whose listed files are missing or whose publication record is malformed, and skip it as a trend/comparison candidate. Packets from earlier versions have no publication record and stay readable. This is crash-recovery completeness, not authenticity against manual filesystem edits. Post-check signing/approvals are consumed by projections/authorization, not by rechecking the same id.

The additive `changedFileDigests` map snapshots **every declared changed path**, independently of the source analysis inventory. Values are `sha256:<64 lowercase hex digits>` or `sha256:missing` for paths absent at check time. Creation/deletion/content changes are drift. If this map exists, each changed path must have a valid entry; malformed maps fail closed. Legacy packets without it use existing `files[].digest` where available; an unrecorded changed path surfaces drift with `expected: "sha256:unrecorded"`, requiring a new check before authorization. Source-analysis `files` remains source-only.

Command completion and decisions are separate contracts: `check`, `govern`, and `authorize` may exit zero with failing/denying outcomes. CI must assert a matching projected verdict, no drift/blocking governance, and an approving exact-run authorization if its policy requires it; see `ci-integration.md`.

For adoption-facing parser habits across legacy packets, additive fields, authorization records, and next-evidence sidecars, see `docs/adoption/artifact-consumer-compatibility-guide.md`.

Consumer-safe parsing rules:

- read `run.json` as the source of truth for changed scope, evidence, verdict, control-plane snapshot, and `nextEvidenceAction`
- tolerate unknown optional fields unless release notes explicitly mark a breaking change
- treat absent additive fields as unknown/not-provided, not as proof of success
- fail closed on unsupported or malformed control-plane snapshots when making governance or authorization decisions
- use `report --json` when a projected machine view is desired; it includes additive `decisionContext` metadata instead of pretending to be raw `run.json`
- use authorization, bundle, amendment, witness receipt, and next-evidence-action sidecars as run-bound records/projections, not independent authority over the reviewed run

Complexity, coverage and mutation evidence semantics (since 0.8.0; see `docs/releases/migrations/legacy-quality-native-correctness.md`):

- `complexity[]` has one entry per function-like node with an executable body: functions, methods, constructors, `get`/`set` accessors, arrows and function expressions. Abstract and overload-only signatures and everything inside a `declare` declaration have no entry. `symbol` is `<kind>:<name>` with whitespace collapsed; kinds are `function`, `method`, `constructor`, `get`, `set`, `arrow`, `function-expression`. Arrows and function expressions take the name they are bound to (variable, property, class field, parameter or destructuring default, assignment target, `default`); callbacks stay `<anonymous@line>`.
- `complexity` counts decision points in the function's own body; nested functions are separate entries.
- `coveragePct` is the percent (0-100) of the function's LCOV-instrumented `DA` lines that executed; a function without `DA` lines is measured by its `FN`/`FNDA` entry record (100 or 0). The additive `coverageStatus` is `measured`, or names why coverage is unknown: `missing`, `ambiguous` (several LCOV records match by suffix), `malformed` (unreadable DA records), `mismatched` (LCOV lines past the end of the source) or `not-instrumented`. Unknown coverage has `coveragePct: 0` and a fully-uncovered CRAP score; for changed functions the verdict carries a warning. Treat an absent `coverageStatus` (older packets) as not provided.
- `coverage[]` holds one entry per LCOV file: repeated records merge and their hits add up. The additive `malformedLines` counts DA records that could not be read (the file's `pct` is then 0); the additive `functionHits` maps `FN` start lines to `FNDA` hits.
- Mutation sites cover `+`/`-`/`*`, strict and loose equality, relational boundaries, `&&`/`||`, `true`/`false`, `++`/`--`, numeric `0`/`1` (not property or destructuring keys) and condition inversion in `if`, `?:`, `while`, `do` and `for`. Type nodes, interfaces, type aliases, type parameters, ambient (`declare`) declarations and `.d.ts` files never yield a site; a class `extends` expression does, because it runs. A replacement that would lex together with a neighboring character (forming `//`, `/*`, `*/`, `++` or `--`) is skipped. New `operator` values are `*`, `==`, `!=`, `++`, `--`, `0`, `1` and `condition`.

Mutation selection and execution provenance (since 0.8.0; see `docs/releases/migrations/native-selection.md`):

- `run.json` carries additive `mutationSelection` (version `1`): the policy (`coveredOnly`, `maxSites`, `maxDurationMs`, `targets`), counts (`discovered`, `eligible`, `selected`, `excluded`, `executed`, `cached`, `unobserved`), every target's resolution, every excluded site with its reason, and `complete`. Only sites in changed-scope files are discovered. Each target reports `matchedSites` (eligible) and `selectedSites` (after the site budget). `complete` is true only when every selected site has an assertion verdict (killed or survived) or is invalid code, behind a passing baseline; an execution error or an unrun site makes it false.
- Each mutation result carries additive `origin`: `executed` this run, `cached` from the fingerprinted manifest, or `not-executed`. `error` results carry `errorKind`: `timeout`, `command-missing`, `signal` (the test process was killed, so no assertion verdict exists), `spawn`, `baseline` or `budget`. Only killed, survived and invalid outcomes are cached; errors are always re-run.
- `ts-quality mutations preview [--json]` prints the same ledger and the sites `check` would mutate, and runs no command and writes nothing.
- Explicit targets (`check --mutation-targets` or config `mutations.targets`) narrow, never widen, the changed scope. `check` refuses unresolved command-line targets before reserving the run id or running any command, and unresolved configured targets after coverage generation but before any witness or mutant command. Runs with different mutation selections (targets or time budget) are not trend-comparable.

Changed scope and mutation breadth (since 0.9.0; see `docs/releases/migrations/v0.9.0.md`):

- Unified diff bodies yield `changedRegions` with `kind` `added` (new-side lines), `deletion` (an empty interval at a gap) or `metadata` (no lines). Do not use the enclosing `hunkSpan` as changed lines. Legacy and synthetic header-only inputs need not have a kind.
- `mutationSelection.selected[].stratum` is an opaque group label. `mutationSelection.strata` counts eligible groups (`total`) and groups with a selected site (`sampled`), not executed tests. `analysisWarnings` can flag `unsampled-mutation-strata` or `diff-source-mismatch` without changing policy.
- `verdict.mutationEvidence` is `measured`, `missing` or `not-applicable`. With no mutation results, only a nonempty changed file set with explicit regions for every file, all deletion or metadata, qualifies for `not-applicable`. Do not infer this from an empty result list or an absent field in an old packet.

Generated changed scope (since 0.10.0; see `docs/config-reference.md` and `docs/decisions/2026-12-25-ts-quality-owns-diff-generation.md`):

- `changeSet.gitRange: { base, head? }` makes ts-quality generate the diff with pinned git settings; it is exclusive with `changeSet.diffFile`. With `head`, `check` refuses unless `head` is the checked-out `HEAD` and analyzed source is clean.
- `run.json` `analysis.changeSource` (additive, only for `gitRange`) records `kind` `git-range`, `base`, `baseCommit`, optional `head`, `headCommit`, `target` (`worktree` or `head`), `gitVersion`, `gitArgs` and `patchDigest` over the whole unfiltered patch.

Derived navigation and lineage (since 0.8.0; see `docs/releases/migrations/native-navigation.md`):

- `run.json` carries additive `mutationContext` (version `1`: test command, timeout, runtime, ts-quality version, sanitized environment digest, test-file digests, one digest over all other non-hidden repository files, and dependency digests).
- `ts-quality navigate [--json]` is read-only: version `1`, kind `ts-quality-navigation`, `derived: true`. It reports `nextEvidenceAction.primaryAction` unchanged, a separately labeled `headline`, an ordered `queue` (each item with `class`, `severity`, `scope`, `identity`, `why`, optional inert `experiment`, and `orderKey`), and the three comparison types (cache reuse, aggregate trend, intervention lineage) as separate claims. It never writes, never runs a test, and its Git facts (`--git-horizon`) are not evidence.
- Intervention lineage clears a single mutation site only for a fresh green kill of the same site identity when nothing but the declared test files changed (no source, support file, config, policy, command, timeout, runtime, environment, dependency or tool change); everything else is labeled or unknown, and invariant obligations are never cleared by it. Queue severities follow the verdict's own findings, including waivers, and a blocked verdict always has a blocking headline.

Package artifact-reference index (since 0.8.0; see `docs/releases/migrations/native-package-index.md`):

- `ts-quality index write` writes kind `ts-quality-package-index`, `schemaVersion` 1, to `.ts-quality/package-index.json` (or `--out`, inside the root and never inside `.ts-quality/runs`). It holds:
  - `scope` (`all` or `selected`, `package-json` discovery);
  - `runs` (each with `selection` `explicit` or `latest-pointer` and `artifacts` with `path`, `sha256` and `bytes`);
  - `packages` (`path`, `name`, `manifest`, `status` `evidence-present` or `no-run-evidence`, and `evidence`);
  - `outsideIndexedPackages`;
  - `completeness` (`executedCoverageClaim` is always `none`);
  - `upload.paths`.
  Output is byte-identical for identical inputs.
- `ts-quality index inspect --json` is read-only and returns kind `ts-quality-package-index-inspection`, version `1`:
  - references are `fresh`, `changed` or `missing`, and `references.state` is `fresh` or `stale`;
  - `enumeration` is `current`, `changed` or `not-applicable`;
  - per package, `state` is `current`, `source-unavailable`, `stale` or `no-run-evidence`, and `quality` gives the run outcome, merge confidence, `findingsInPackage` and source `current`, `drifted` or `unavailable`.

  It exits 0 for facts. It exits 1 for an unknown kind or schema version, paths outside the root, symbolic links (including symlinked changed files or control-plane files), inconsistent completeness, or evidence that does not partition each run's changed files exactly once. It is not a verdict, approval or release permission. Index bytes do not depend on the locale.
- The public API adds `writePackageIndexFile`, `inspectPackageIndexFile`, `renderPackageIndexInspectionFile`, `parsePackageIndex` and the types `PackageIndex` and `PackageIndexInspection`.

Protected top-level artifact expectations:

| Artifact | Authority role | Required consumer habit |
|---|---|---|
| `.ts-quality/runs/<run-id>/run.json` | immutable check-time evidence bundle | parse by artifact fields/version; tolerate additive fields |
| `verdict.json` | verdict projection from the run | treat as derived from `run.json` |
| `report.json` / `report --json` | machine report projection with `decisionContext` | distinguish persisted check-time report from later projected views |
| `authorize.<agent>.<action>.json` | run-bound legitimacy decision | require `evidenceContext` / run id to match the reviewed run |
| `bundle.<agent>.<action>.json` | proof-carrying change bundle | treat as paired with the authorization decision, not as broader approval |
| `.ts-quality/amendments/*.result.json` | amendment evaluation result | treat proposal + constitution as authority; result is the evaluated decision record |
| `.ts-quality/witnesses/*.receipt.json` | execution receipt for a witness record | do not consume receipts as scenario support witnesses |
| `next-evidence-action.json` | canonical next evidence obligation | prefer over scraping verdict prose |

## Negative-path contract

A healthy public contract must explain blocks, not only green runs. Negative paths that downstream docs, fixtures, or release verification should continue to exercise include:

- mutation survivors: `check` lowers confidence, emits `primaryAction.kind: "mutation-survivors"`, and names survivor remediation evidence
- missing coverage: `check` fails or blocks with a coverage-oriented `nextEvidenceAction` unless configured generation succeeds
- missing or stale witness: invariant support stays lexical/missing rather than execution-backed
- governance boundary violation: `govern` and `authorize` surface blocking findings tied to the exact run
- wrong-run approval/attestation: projected decision surfaces fail closed instead of trusting ambient files
- insufficient agent grant or confidence floor: `authorize` returns a non-approval outcome such as human approval required
- malformed or unsupported control-plane snapshot: governance/authorization projections instruct the operator to rerun rather than silently projecting stale authority

Automation should prefer explicit non-zero command status plus the generated artifact fields over prose matching when asserting these paths. The concrete docs-only pilot plan for the governance boundary, wrong-run authorization, and insufficient-grant cases is `docs/adoption/negative-governance-authorization-pilot.md`.

## Minimum viable adoption story

The protected minimum public adoption story is:

1. run `doctor --machine --changed <slice>` to obtain a compact setup packet before inventing setup steps
2. create one manual `witness test` artifact for the behavior-bearing slice
3. run `check --run-id <id>` and confirm the matching witness is consumed as execution-backed evidence
4. read `report --run-id <id>` and `explain --run-id <id>` as the operator-facing projections
5. run `retention [--config <file>] [--machine]` when converting pilot output into repo assets so reusable config/control-plane/witness/public-key files are distinguished from generated run artifacts, latest pointers, mutation scratch files, coverage output, receipt sidecars, and private keys

The shared public CLI contract fixture proves the core evidence sequence from an installed package and records it as `doctor-machine -> manual witness -> check -> report/explain by run id`. The retention projection is an additive read-only adoption aid, not a new authority over `run.json` or repository policy.

## Protected run-artifact compatibility expectation

Current run artifacts declare `version: "0.2.0"` because `0.2.0` introduced additive run fields. The current public contract does not require downstream parsers to understand every optional field, but it does require repo-owned projections to tolerate older run packets without newer additive fields. Adoption consumers should follow `docs/adoption/artifact-consumer-compatibility-guide.md` when deciding which missing, malformed, legacy, or future fields are display-only versus fail-closed decision inputs.

Installed-package smoke, checked-in parser fixtures under `fixtures/artifact-compatibility/`, and historical governed-app run captures under `fixtures/governed-app/.ts-quality/runs/` currently prove a run-artifact compatibility matrix:

- a legacy `0.1.0`-style run packet without additive `0.2.x` fields still projects through `report --json`, `explain`, `plan`, `govern`, and `authorize`
- a current `0.2.0` packet carrying unknown future optional fields still projects through those same surfaces without requiring downstream parsers or repo projections to understand the unknown fields
- a current `0.2.0` packet whose `nextEvidenceAction` lacks recent optional sidecar fields such as `sidecarSufficiency`, `taskManifest.guidance`, and per-step behavior guidance still projects through those same surfaces
- unsupported or malformed control-plane snapshots fail closed with a re-run instruction instead of being silently projected into authorization or governance decisions
- older checked-in governed-app run captures that predate current additive fields remain readable through selected-run report, explain, plan, govern, and authorize projections
- packaging smoke replays that historical capture and all four real target captures through the fresh installed tarball, preserving packet bytes; Jest missing-source drift still denies authorization, and real Bun-derived absent/future-field cases remain projectable while invalid snapshots reject every projection

Captured-packet replay is compatibility proof, not current target execution, refreshed witness binding, accepted adoption, or scale proof. The Bun compatibility capture still analyzes one source. Separately, `fixtures/bun-scale-proof/` retains a **new 176-source** pinned execution and tested cold-cache reconstruction with complete compressed raw evidence, current witness/baseline support and genuine fail19/deny. It uses local prepared0.7/Node26/Bun1.3.12; historical Node22/public0.6 packet identity remains unrecovered. Neither proof is accepted adoption or public availability. See `docs/adoption/bun-scale-reproducibility-assessment.json`.

Protected compatibility principle:

- additive fields may be added when they improve explainability or traceability
- downstream projections must not require optional additive fields unless release notes call out a breaking change
- unsupported or malformed control-plane snapshots still fail closed with a re-run instruction
- `run.json` remains the immutable check-time source of truth; Markdown and stdout are projections

## Protected release-note contract

Release notes are local release-please-style notes with these sections:

- `### Breaking Changes`
- at least one categorized change section such as `### Added`, `### Changed`, or `### Fixed`
- `### Agent migration notes`

If a change affects agent prompts, parsers, fixtures, machine protocols, artifact schemas, or operator command paths, the agent migration notes must say what downstream agents need to do.

## Current non-goals

This baseline does not claim:

- full semantic proof from natural-language invariants
- stable major-version API guarantees
- solved adoption across every repo shape
- that sample artifacts are authority over run artifacts

The contract is narrower: deterministic evidence packets, public operator paths, compact diagnostics, witness semantics, and projection compatibility should be hard to regress accidentally.
