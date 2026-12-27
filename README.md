---
summary: "Product overview for ts-quality alpha: deterministic evidence, explainable trust, and CLI entrypoints."
read_when:
  - "When onboarding to this repo"
  - "When validating the shipped CLI surface or artifact contract"
type: "reference"
---

# ts-quality

[![Completely Vibe Engineered](https://img.shields.io/badge/completely-vibe%20engineered-ff4fd8?style=for-the-badge)](https://github.com/tryingET/ts-quality)
[![Alpha](https://img.shields.io/badge/status-alpha-f59e0b?style=for-the-badge)](https://github.com/tryingET/ts-quality/blob/main/CHANGELOG.md)
[![Verify](https://img.shields.io/github/actions/workflow/status/tryingET/ts-quality/ci.yml?branch=main&style=for-the-badge&label=verify)](https://github.com/tryingET/ts-quality/actions/workflows/ci.yml)
[![Node >=22](https://img.shields.io/badge/node-%3E%3D22-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://github.com/tryingET/ts-quality/blob/main/package.json)
[![License: MIT with rider](https://img.shields.io/badge/license-MIT%20with%20rider-2563eb?style=for-the-badge)](https://github.com/tryingET/ts-quality/blob/main/LICENSE)
[![Latest Release](https://img.shields.io/github/v/release/tryingET/ts-quality?style=for-the-badge)](https://github.com/tryingET/ts-quality/releases)

> **Special notice:** yes, this project is **completely vibe engineered** — but the artifacts, mutation pressure, governance checks, and authorization surfaces are intentionally deterministic.

**Deterministic TypeScript quality for teams building with agents — and for agents building with agents.**

`ts-quality` turns software-change evidence into explainable trust.
It is an offline-first TypeScript quality platform that combines structural risk, mutation pressure, invariant evidence, constitutional governance, and legitimacy checks into one inspectable review surface.

If you are building agentic systems in TypeScript, this repo is aimed directly at the hard part: not generating more code, but deciding **when a change is actually trustworthy**.

## Why this exists

AI-heavy repos fail in boring ways:

- tests pass but barely constrain behavior
- mutation pressure is missing or fake-green
- architectural boundaries are violated through aliases or clever indirection
- approvals and attestations drift away from the exact run being reviewed
- teams talk about “confidence” without a durable evidence trail

`ts-quality` is designed to make those failure modes explicit.
It does not try to be mystical. It tries to be **deterministic, inspectable, and usable in real repos**.

## Why agent builders care

When agents write code, review code, or authorize code, you need more than style checks:

- **Evidence** — what changed, what is covered, and what is risky?
- **Behavior pressure** — do tests actually kill meaningful mutants?
- **Intent alignment** — do invariants and focused tests support the claimed behavior?
- **Boundary safety** — did the change cross a forbidden architectural line?
- **Legitimacy** — which agent or human had standing to approve, override, or attest to this run?

That is the stack `ts-quality` ships.

## What it does

It progresses through five layers:

1. **Evidence** — `crap4ts` finds risky code and maps LCOV coverage to functions.
2. **Judgment** — `ts-mutate` runs deterministic mutation tests and `ts-quality check` computes merge confidence for changed code.
3. **Understanding** — invariants encode behavior in code and generate deterministic missing-test obligations.
4. **Governance** — constitutions encode architectural boundaries, approvals, rollback evidence, and domain risk budgets.
5. **Legitimacy** — agents, authority grants, attestations, overrides, and amendments determine who may change the system and under what evidence burden.

## What makes this different

### Deterministic depth, not semantic theater

`ts-quality` is intentionally deterministic. It does **not** claim to prove semantics from natural language. Instead it combines:

- structural evidence (coverage + CRAP)
- behavioral pressure (mutation outcomes)
- focused lexical test evidence for invariants
- explicit governance and legitimacy rules

Invariant scenario support is therefore a deterministic lexical witness, not execution-backed behavioral proof. Current lexical-only matches are reported as `lexically-supported`. The plain `supported` label is now reserved for scenarios backed by explicit execution witness artifacts, so the tool is no longer silently upgrading deterministic lexical alignment into proof-like status.

**Witness safety (since 0.7.0):** generated witnesses and receipts now bind declared source/test bytes, command, runtime and relevant execution context. `check` rejects stale/unbound support; any current scoped failure vetoes matching passes without timestamp-based selection. Regenerate legacy witnesses rather than hand-editing digests; see `docs/releases/migrations/content-bound-witnesses.md`. npm `0.6.0` and earlier do not have this safeguard. It is not exhaustive dependency discovery and not an overall passing verdict.

**0.8.0 evidence correctness:** CRAP now inventories constructors, accessors and assigned functions under readable names, counts each function's own body only, and measures coverage over LCOV-instrumented lines. Unusable coverage (missing, ambiguous, malformed, mismatched or not instrumented) is labeled `coverageStatus` and scored as uncovered, and a changed function with unknown coverage turns a pass into a warning. Mutation testing adds multiplication, loose equality, increment, `0`/`1` and condition-inversion probes and never mutates type-only syntax. You can narrow mutation testing to explicit file, span, symbol or site targets, preview the selection inertly with `ts-quality mutations preview`, and read a per-site selection ledger in `run.json`; a test process killed by a signal no longer counts as a kill. `ts-quality navigate` orders every open fact for a run, reports whether an added assertion killed a survivor under an otherwise unchanged context, and can add Git facts, without changing the protected next action. `ts-quality index write|inspect` builds a package artifact-reference index that can be uploaded and checked elsewhere, with no copied verdict and no coverage claim. Scores and symbols in existing runs can change; see `docs/releases/migrations/v0.8.0.md`.

**0.9.0 changed scope:** Unified diffs (`changeSet.diffFile`) count only added or modified new-side lines, not unchanged context. Pure deletions mark gaps; rename-only and mode-only changes record metadata. A scope consisting entirely of those regions can have **no applicable mutation score**. With `mutations.maxSites`, eligible regions or functions take turns. Inspect `mutationSelection.strata` for groups the budget missed and `analysisWarnings` for disagreements between added lines and source.

**0.10.0 diff generation and process cleanup:** `changeSet.gitRange: { base, head? }` lets ts-quality run git itself, with pinned settings, instead of reading a diff a wrapper composed; `run.json` `analysis.changeSource` records the resolved commits, git version, arguments and patch digest. On POSIX hosts mutation, coverage-generation and witness commands each run as their own process group, which is killed and awaited when the command ends, times out or ts-quality is interrupted, so test-runner workers no longer outlive a run. No evidence changes for existing configs.

### Governance that follows real import flow

The governance layer is built to catch the kinds of boundary bypasses that show up in real TypeScript codebases, not just toy `import x from 'y'` examples.

It now catches forbidden imports that flow through:

- re-export declarations and TS `import = require(...)` declarations
- local `require` aliases
- chained assignments
- sequence-expression aliases when the final operand resolves to the loader
- statically-resolved conditional aliases when the condition collapses to one branch
- logical fallback aliases (`||`, `&&`, `??`) when static semantics make the loader flow explicit
- destructuring
- aliased destructuring containers
- destructured parameter defaults
- property access and element access on tracked containers
- object and array rest bindings
- extensionless imports, TS path aliases, and dynamic imports

When a boundary-scoped file uses a non-literal `import(...)` or `require(...)` target that cannot be statically proven safe, governance fails closed instead of silently assuming the target is fine.

### Run-bound decisions instead of ambient trust

Downstream decisions are anchored to the exact reviewed run:

- `check` snapshots the immutable evidence/control-plane bundle into `run.json`; current source requires an unused run id for every new check, reserved before commands execute (failed/interrupted reservations also require a new id)
- `report.json` and `report --json` keep the same run fields but add `decisionContext` metadata so operators can tell whether they are looking at the persisted check-time report or a later projected decision view
- `explain`, `report`, `plan`, `govern`, and `authorize` can all target that exact persisted run via `--run-id <id>`
- when `--run-id` is omitted, those read/projection commands fall back to `.ts-quality/latest.json`
- approvals, waivers, and attestations are re-evaluated only when they target that run correctly; authorization also re-applies overrides against the exact scoped run
- drift in changed files or control-plane inputs is surfaced on projected review surfaces and causes authorization to fail closed; since 0.7.0, independent digests cover every explicitly changed path, including tests/config/excluded files and missing paths, and a legacy path without a digest never counts as fresh

That matters a lot in agent-heavy workflows, where generated artifacts and support files can change quickly.

The run-id and complete changed-path safeguards ship in `0.7.0`; npm `0.6.0` and earlier do not have them. Also, `check`, `govern`, and `authorize` can exit zero while their decision blocks the change. Use the explicit artifact assertions in `docs/ci-integration.md` when enforcing CI policy.

## Try it now

**Upgrading to `0.10.0`:** No migration from `0.9.0`; switching from `changeSet.diffFile` to `changeSet.gitRange` is optional. **Upgrading to `0.9.0`:** Refresh the diff against the analyzed source, preview mutation selection again and run `check` with a new run id. Use that run as the first point of a new trend, not as a score change against `0.8.0`. See the [0.9.0 migration map](docs/releases/migrations/v0.9.0.md); earlier upgrades start with the [0.7.0](docs/releases/migrations/v0.7.0.md) and [0.8.0](docs/releases/migrations/v0.8.0.md) maps as applicable.

Start with the published package when you are evaluating a target repo. Use the repo-from-source and release-maintainer paths only when you are developing or releasing `ts-quality` itself.

### 1) Use the published package in a target repo

```bash
npm install --save-dev ts-quality
npx ts-quality --version
npx ts-quality init
npx ts-quality materialize
```

Then configure the generated `ts-quality.config.ts` for your repo's test, coverage, changed-scope, invariant, governance, and agent surfaces. `check` intentionally requires explicit changed scope from CLI `--changed`, config `changeSet.files`, or a diff file; it fails closed instead of silently widening to the whole repo. If `coverage/lcov.info` is missing, configure `coverage.generateCommand` so `check` can create and consume LCOV before scoring structural risk.

A typical bounded review command looks like:

```bash
npx ts-quality check --changed src/auth/token.ts --run-id review-001
npx ts-quality explain --run-id review-001
npx ts-quality report --run-id review-001
npx ts-quality govern --run-id review-001
```

When one invariant scenario needs runtime proof, add one focused witness before the next `check` instead of widening to a repo-global green run. Choose the command after `--` from the target repo evidence you would trust in review: prefer a module-level test or repo-local npm script, use repo-global `npm test` only as baseline evidence when it cannot target the changed behavior, and run the target repo build first when the witness imports built TypeScript output. `check` discovers matching pass witnesses under `.ts-quality/witnesses/**/*.json` by invariant id, scenario id, and impacted source scope, so the manual witness path below is first-class evidence without duplicating the path in invariant config.

```bash
npx ts-quality witness test \
  --invariant auth.refresh.validity \
  --scenario expired-boundary \
  --source-files src/auth/token.ts \
  --test-files test/auth/token.test.ts \
  --out .ts-quality/witnesses/auth-refresh-expired-boundary.json \
  -- npm run test:auth-refresh --silent
npx ts-quality check --changed src/auth/token.ts --run-id review-002
```

Use `docs/adoption/first-invariant-witness-authoring.md` when writing the first useful invariant and choosing a focused witness without repo-global proof theater; use `docs/adoption/minimal-external-walkthrough.md` for a tiny one-slice rollout example built around `doctor --machine`, one manual witness, one `check`, and run-bound `report`/`explain`; use `docs/adoption/agent-integration-how-to.md` for brownfield adoption, `docs/adoption/accepted-repo-local-adoption.md` to decide when temp-copy or candidate dogfood evidence has become accepted repo-local/live adoption, `docs/adoption/negative-path-examples.md` for truthful fail-closed examples, `docs/adoption/artifact-consumer-compatibility-guide.md` for parser compatibility habits, and `docs/public-contract.md` for the current protected public CLI/artifact/witness/evidence-closure contract.

### 2) Evaluate this repo from source

```bash
npm install
npm run build
npm run verify
```

This validates the repo, regenerates sample artifacts, and checks that reviewed examples stay deterministic.

### 3) Prove the release-maintainer package path

```bash
npm install
npm run build
npm run smoke:packaging
```

This stages the package under `.ts-quality/npm/ts-quality/package`, validates the staged manifest contract, validates staged and packed file boundaries, installs the tarball into a fresh temp project, and proves shipped CLI/API/types plus representative review, governance, legitimacy, materialized-config, drift, manual witness consumption, legacy artifact projection compatibility, and monorepo fixture flows.

If you are preparing a public release, do **not** publish from a local shell. Use `npm run release:plan -- --version <next-version>` and `npm run release:prepare -- --version <next-version> --apply`, then create a GitHub Release whose tag exactly matches the public package version. The publish workflow re-runs the packaging proof and publishes the staged package to npm through Trusted Publishing/OIDC.

### 4) Run the CLI on the included fixture

```bash
node dist/packages/ts-quality/src/cli.js check --root fixtures/governed-app --run-id fixture-review
node dist/packages/ts-quality/src/cli.js explain --root fixtures/governed-app --run-id fixture-review
node dist/packages/ts-quality/src/cli.js report --root fixtures/governed-app --run-id fixture-review
node dist/packages/ts-quality/src/cli.js govern --root fixtures/governed-app --run-id fixture-review
node dist/packages/ts-quality/src/cli.js authorize --root fixtures/governed-app --agent release-bot --run-id fixture-review
```

### 5) Inspect the generated outputs

Look at:

```text
.ts-quality/runs/<run-id>/run.json
.ts-quality/runs/<run-id>/verdict.json
.ts-quality/runs/<run-id>/report.json
.ts-quality/runs/<run-id>/report.md
.ts-quality/runs/<run-id>/pr-summary.md
.ts-quality/runs/<run-id>/check-summary.txt
.ts-quality/runs/<run-id>/explain.txt
.ts-quality/runs/<run-id>/plan.txt
.ts-quality/runs/<run-id>/govern.txt
.ts-quality/runs/<run-id>/attestation-verify.txt
.ts-quality/runs/<run-id>/execution-witnesses.json        # optional, when witness plans were considered
.ts-quality/runs/<run-id>/execution-witnesses.txt         # optional, when witness plans were considered
.ts-quality/runs/<run-id>/authorize.<agent>.<action>.json
.ts-quality/runs/<run-id>/bundle.<agent>.<action>.json
.ts-quality/amendments/<proposal-id>.result.json
.ts-quality/amendments/<proposal-id>.result.txt
```

If you want a reviewed example bundle without generating your own first, see:

```text
examples/artifacts/governed-app/
```

The checked-in sample bundle includes legitimacy-facing operator surfaces such as:

```text
examples/artifacts/governed-app/authorize.release-bot.json
examples/artifacts/governed-app/authorize.maintainer-approved.json
examples/artifacts/governed-app/attestation.verify.txt
examples/artifacts/governed-app/amend.txt
```

## Top-level commands

```bash
npx ts-quality init [--preset node-test|node-test-ts-dist|vitest|jest]
npx ts-quality doctor [--changed <a,b,c>] [--machine]
npx ts-quality materialize
npx ts-quality adopt --from-run /path/to/source/.ts-quality/runs/<run-id>
npx ts-quality retention [--config <file>] [--machine]
npx ts-quality check [--run-id <id>]
npx ts-quality explain [--run-id <id>]
npx ts-quality report [--run-id <id>]
npx ts-quality trend
npx ts-quality index write --all [--run-id <id[,id]>]
npx ts-quality index inspect [--package <dir>] [--json]
npx ts-quality plan [--run-id <id>]
npx ts-quality govern [--run-id <id>]
npx ts-quality authorize --agent release-bot [--run-id <id>]
npx ts-quality witness test --invariant auth.refresh.validity --scenario expired-boundary --source-files src/auth/token.js --test-files test/token.test.js --out .ts-quality/witnesses/auth-refresh-expired-boundary.json -- node --test test/token.test.js
npx ts-quality witness refresh [--changed <a,b,c>]
npx ts-quality attest sign --issuer ci.verify --key-id sample --private-key .ts-quality/keys/sample.pem --subject .ts-quality/runs/<run-id>/verdict.json --claims ci.tests.passed --out .ts-quality/attestations/ci.tests.passed.json
npx ts-quality attest verify --attestation .ts-quality/attestations/ci.tests.passed.json --trusted-keys .ts-quality/keys
npx ts-quality amend --proposal proposal.json
```

When `--run-id` is omitted on `explain`, `report`, `plan`, `govern`, or `authorize`, the CLI uses `.ts-quality/latest.json`. Pass an explicit run id whenever multiple reviewed runs coexist and you want to avoid ambient latest-pointer selection. For CLI `--changed`, pass one value and comma-separate multiple files, for example `--changed "src/a.ts,src/b.ts"`; repeated value options such as `--changed src/a.ts --changed src/b.ts` are rejected by strict option validation.

`doctor` is read-only adoption diagnostics: it inspects package scripts, config presence, changed scope, LCOV presence, `coverage.generateCommand`, mutation command shape, runtime mirror roots, likely TypeScript `src/**` vs built-output coverage risk, and artifact-retention guidance without running tests or mutating `package.json`. When the installed version supports it (`ts-quality doctor --help` lists `--machine`), use `doctor --machine` as the compact harnessed-LLM / agent diagnostic line protocol for setup decisions; it intentionally avoids heavy JSON token overhead. Reserve existing `--json` surfaces such as `report --json` and `attest verify --json` for CI-style generic JSON projections; `retention --machine` is the compact artifact-retention projection. `--json` and `--machine` are command-specific, not global. These are explicit product-local projection contracts, not instances of an accepted shared Agent Experience or bare `AX` concept; see [agent-facing projection terminology](docs/public-contract.md#agent-facing-projection-terminology) and `docs/cli-command-manifest.json` for the machine-readable command/projection matrix. When a package script delegates to a repo-local shell wrapper, `doctor` reads that wrapper (read-only, inside the repository, bounded size) to identify the real test runner, and it recommends a coverage command only when the command writes LCOV. `init --preset node-test-ts-dist` starts TypeScript/dist repos with source-map coverage guidance and `dist`/`lib`/`build` runtime mirrors; `node-test`, `vitest`, and `jest` provide conservative starter command shapes for common runners (`jest` routes through the repository's package manager). `init` also writes first-invariant comments and `.ts-quality/witnesses/README.md` so the first witness starts as one invariant, one scenario, one focused proof command, not repo-global proof theater. During adoption, commit reusable config/control-plane/witness files and keep generated run artifacts, `.ts-quality/latest.json`, `.ts-quality/mutation-manifest.json`, and coverage output ephemeral or gitignored unless the repo deliberately snapshots reviewed samples. When turning a temp pilot into a real repo setup, `ts-quality adopt --from-run /path/to/pilot/.ts-quality/runs/<run-id>` copies only missing reusable config/control-plane/witness files plus trusted public keys (`*.pub.pem`) and omits those ephemeral artifacts, witness receipt sidecars, and private key material. See `docs/adoption/accepted-repo-local-adoption.md` before calling that setup accepted: copied files or candidate worktree evidence are not live adoption until the target repo accepts the repo-local control plane. `ts-quality retention [--config <file>] [--machine]` is the read-only follow-up projection for reviewing which local artifacts should be committed versus kept ephemeral/gitignored after adoption or a pilot run.

`run.json` remains the immutable `check`-time bundle. `report --json` emits the selected run plus an additive `decisionContext` block instead of echoing raw `run.json` bytes, so automation can tell whether it is reading the persisted check-time report or a later projected decision view and whether drift was detected.

`trend` only compares the latest run against the nearest earlier **comparable** run. If changed scope, invariant baseline, or snapped policy/constitution baseline differs, it reports that no comparable prior run exists instead of inventing a misleading delta.

`witness test` is the first-witness surface: use it for one invariant, one scenario, one changed behavior, and one focused proof command when lexical support should become execution-backed support. Pick that proof command deliberately: start from the changed source file and focused test file, prefer a module-level target-repo command such as `npm run test:auth-refresh --silent` or `node --test test/auth/token.test.js`, and hide long TypeScript loader/env/source-mode invocations behind a repo-local npm script before invoking it after `--`. `witness refresh` is the repo-native pre-check surface for running all configured impacted execution-witness commands from the current changed scope and writing their artifacts before `check`. `check` also auto-generates those same configured witnesses when you skip the explicit pre-refresh step, but `witness refresh` is useful in CI or when you want witness artifact churn to be an explicit stage. For the canonical witness contract and config surface, see `docs/invariant-dsl.md` and `docs/config-reference.md`; for the recommended CI/operator flow, see `docs/ci-integration.md`.

Agent-facing guides are split by job:
- `docs/harnessed-llm-operator-guide.md` for AI agents maintaining or reviewing this `ts-quality` repo itself: read order, command selection, artifact boundaries, and improvement/removal candidates.
- `docs/adoption/agent-integration-how-to.md` for AI agents integrating `ts-quality` into an existing target repo.
- `docs/adoption/accepted-repo-local-adoption.md` for distinguishing accepted repo-local/live adoption from temp-copy pilots and candidate dogfood evidence.
- `docs/adoption/greenfield-bootstrap-how-to.md` for AI agents adding `ts-quality` to a new repo from the beginning.
- `docs/adoption/minimal-external-walkthrough.md` for a tiny one-slice target-repo example.
- `docs/adoption/negative-path-examples.md` for adoption cases where coverage, witnesses, governance, or legitimacy still block truthfully.
- `docs/adoption/artifact-consumer-compatibility-guide.md` for parser habits across legacy run packets, additive fields, authorization records, and evidence-closure sidecars.
- `docs/cli-command-manifest.json` for a machine-readable authored projection of CLI commands, options, reads, writes, and artifacts.

For adoption work, use `docs/adoption/repo-screening-entry.template.json` plus `node scripts/register-screening-catalog.mjs --entry ...` after repo-local truth is stable to keep the central rollout catalog aligned.

`authorize` writes `.ts-quality/runs/<run-id>/authorize.<agent>.<action>.json` and the paired `.ts-quality/runs/<run-id>/bundle.<agent>.<action>.json`. The decision artifact remains the operator-facing legitimacy record, while its additive `evidenceContext` points back to the exact evaluated run, blocking governance findings, run-scoped attestation verification outcomes, and the first at-risk invariant provenance summary instead of inventing a second authority beyond `run.json` and the paired bundle.

`amend` writes `.ts-quality/amendments/<proposal-id>.result.json`, mirrors the same JSON to stdout, and also writes a concise human-readable `.ts-quality/amendments/<proposal-id>.result.txt` summary. The JSON result remains authoritative for automation, while the additive `proposalContext` block is also projected into the reviewed text surface so operators can see the proposal title/rationale, explicit evidence entries, per-change rule summary, and approval-burden basis without inventing a second amendment authority beyond the proposal and constitution.

`attest sign` expects `--subject` to point at a repo-local artifact under `--root` (for example `.ts-quality/runs/<run-id>/verdict.json`), reports missing repo-local subjects as missing input, and rejects subjects that only appear repo-local through symlink escapes outside the repository root. Signed subject digests bind to the exact file bytes on disk instead of a UTF-8-decoded text view, so binary or malformed-byte subjects cannot mutate silently while still verifying. `attest verify` defaults to human-readable text output and also supports `--json` for a versioned machine-readable verification record. Single-file CLI verification still treats an unreadable attestation path as an operator error with a non-zero exit, while malformed JSON or schema-invalid attestation content is reported through the canonical verification record. Signed `payload.runId` / `payload.artifactName` are only valid for run-scoped subjects under `.ts-quality/runs/<run-id>/...`, persisted run artifacts redact raw OS read-error detail for unreadable attestation files, and signing plus verification now share the same attestation-contract validation: blank issuers are rejected, renderable issuer/subject metadata cannot contain control, next-line, line/paragraph separator, bidi override/isolation, zero-width, BOM, or other invisible Unicode format characters, run-scoped payload metadata must match the signed `subjectFile`, the CLI fails closed on duplicate, unknown, missing-value, or subcommand-irrelevant options instead of swallowing them silently, and human-readable verification output plus CLI error text escape unsafe characters that arrive from filenames, paths, or other fallback labels instead of rendering them raw. Every `check` also writes `.ts-quality/runs/<run-id>/attestation-verify.txt` using that same human-readable verification framing so run-bound legitimacy review stays attached to the evaluated run.

## What a run produces

A successful `check` writes a stable evidence bundle under `.ts-quality/runs/<run-id>/`:

- `run.json` — immutable machine-readable run bundle
- `verdict.json` — merge-confidence verdict
- `report.json` — machine-readable report view with additive `decisionContext` metadata (`projection`, `drift`)
- `report.md` — human-readable report
- `pr-summary.md` — PR-facing summary with concise invariant evidence provenance
- `check-summary.txt` — terse run-status summary with the first at-risk invariant provenance when present; when configured witness commands run, it also records auto-ran vs skipped execution witness activity
- `explain.txt` — explanation trail
- `plan.txt` — governance plan with related invariant evidence provenance for the at-risk claim
- `govern.txt` — governance findings with related invariant evidence provenance for the at-risk claim
- optional `execution-witnesses.json` / `execution-witnesses.txt` — additive per-run summary of configured execution witness commands that auto-ran and those skipped by scope
- optional `coverage-generation.json` / `coverage-generation.txt` — sidecar receipt when configured LCOV generation was attempted
- optional `mutation-remediation.json` — actionable surviving-mutant payload with file, site id, span, original/replacement snippets, command, and assertion hint when available
- `next-evidence-action.json` / `next-evidence-action.txt` — canonical actionable evidence-closure packet with one prioritized `primaryAction`, compact coverage/mutation/witness/governance/confidence basis, completion criteria, focused commands when known, and artifact paths to inspect
- `next-evidence-action.prompt.md` — LLM-facing closure handoff that names edit targets, evidence targets, rerun commands, completion criteria, and non-blocking signals
- `next-evidence-action.ak-task.json` — task-manifest projection with title, allowed/required paths, commands, and completion criteria for turning the closure packet into bounded work

`run.json` also carries additive execution receipts that make the run boundary explicit instead of implicit:

- `analysis` records the preallocated run id, canonical config path, canonical coverage path, exact changed scope, source file set, runtime mirror roots, and mutation execution fingerprint
- `controlPlane` records a schema-versioned run-bound snapshot of the config digest, policy defaults, constitution digest + rules, agent digest + grants, and the exact support-path bindings for later approval/waiver/override/attestation lookups
- `mutationBaseline` records whether the baseline test command was green before mutants were interpreted
- `coverageGeneration` records configured LCOV generation attempts, and `analysisWarnings` can flag adoption risks such as LCOV that covers `dist/**`/`lib/**`/`build/**` while changed `src/**/*.ts` files have no source-mapped coverage entry
- `mutationRemediation.survivors[]` makes surviving mutants actionable with exact site metadata and a concise next assertion hint
- `verdict.confidenceBreakdown` shows base confidence, deterministic penalties/credits, and final confidence so a low merge-confidence number has an auditable arithmetic trail
- `nextEvidenceAction.evidenceBasis` and `nextEvidenceAction.primaryAction` turn the same facts into the next executable closure step; for example, high LCOV with surviving mutants becomes a mutation-survivor action rather than a vague low-score warning
- `nextEvidenceAction.primaryAction.suggestedEditFiles`, `groups`, `taskManifest`, and optional `expectedConfidenceLift` make survivor remediation easier for agents to apply without guessing whether to edit tests, source, governance, or coverage setup
- Agents should treat `nextEvidenceAction` as bounded evidence work: keep follow-up edits inside suggested files or named witness/governance/coverage targets, preserve explicit `--changed` / `--run-id` bindings, and do not widen scope or lower thresholds just to turn a failed run green

Each impacted invariant also carries a structured `behaviorClaims[].evidenceSummary` in `run.json`, exposing the invariant-scoped evidence basis directly: `evidenceSemantics` / `evidenceSemanticsSummary`, impacted files, focused tests, optional `executionWitnessFiles`, changed functions, coverage pressure, mutation counts, per-scenario support, and named deterministic sub-signals such as `focused-test-alignment`, `execution-witness`, `scenario-support`, `coverage-pressure`, `mutation-pressure`, and `changed-function-pressure`. Every sub-signal is also labeled as `explicit`, `inferred`, or `missing` so reviewers can tell whether support came from direct configured/artifact evidence or deterministic alignment heuristics.

`run.json` is the historical source of truth for what `check` persisted. The generated `report.json` is the check-time report view over that run, and later `report --json` / `explain` / `plan` / `govern` / `authorize` calls reproject the selected run with current targeted approvals, waivers, attestations, and drift detection instead of blindly echoing the persisted bundle.

Execution witness artifacts now also persist additive sidecar receipts beside the witness file itself (for example `.ts-quality/witnesses/<name>.receipt.json`), recording the exact command, scoped source/test files, and execution receipt that produced the witness. That keeps execution-backed invariant support inspectable instead of collapsing it into a naked pass artifact.

Authorization artifacts written by `ts-quality authorize` add an additive `evidenceContext` that points back to the exact evaluated run (`runId`, artifact paths, blocking governance findings, run-scoped attestation verification outcomes, and the first at-risk invariant provenance summary). The paired `bundle.<agent>.<action>.json` artifact carries the same run-scoped attestation verification summary so legitimacy inputs remain inspectable at the exact authorization boundary without inventing a second evidence authority beyond `run.json`.

## What makes a run meaningful

A strong `ts-quality` result depends on explicit inputs, not hidden inference:

- **Explicit changed scope** — provide CLI `--changed <a,b,c>`, `changeSet.files`, a `changeSet.gitRange` (ts-quality runs git itself), or a `changeSet.diffFile` with at least one changed hunk. `check` fails closed when no changed scope is supplied instead of silently widening to the whole repo.
- **Stale diffs** — `diff-source-mismatch` means a `+` line in `changeSet.diffFile` differs from the analyzed file at that line number. Regenerate one diff from the intended base to the current worktree rather than concatenating committed and uncommitted diffs, or let ts-quality generate it with `changeSet.gitRange`. The warning does not change scope or the verdict.
- **Coverage evidence** — provide `coverage/lcov.info`, or configure `coverage.generateCommand` to create it when missing, so CRAP and covered-only mutation selection are grounded in executed code. Before running that command, `check` creates the parent directory for `coverage.lcovPath`; generation is fail-closed and recorded as additive run and sidecar receipts.
- **Green mutation baseline** — `mutations.testCommand` must pass before mutation results are trusted. A broken baseline blocks mutation scoring instead of pretending every failing run killed a mutant.
- **Executable tests** — `mutations.testCommand` must actually fail when behavior changes, or mutants will survive and confidence will drop. The command must contain at least one executable argument.
- **Hermetic mutation execution** — mutation subprocesses drop inherited nested test-runner recursion context (for example `NODE_TEST_CONTEXT`) so the same repo does not score differently just because `check` was launched from inside `node --test`.
- **Mutation evidence** — `run.json` records `verdict.mutationEvidence` as `measured` only for killed or surviving mutants. No measurement normally means `missing`, not a perfect score. If the entire changed scope consists of deletion anchors or metadata regions, `check`, `explain` and `report` show **Mutation: not applicable** (`not-applicable` in JSON). This earns no kills and incurs no missing-evidence penalty. Even one added line restores normal mutation pressure. See the [applicability decision](docs/decisions/2026-12-14-mutation-applicability.md).
- **Runtime parity for built-output tests** — when tests execute compiled output from roots such as `dist/` or `lib/`, configured runtime mirrors receive mutated JS directly for JS sources and transpiled JS for TS/TSX sources so mutation pressure stays aligned with the runtime under test. If LCOV covers built output but changed TypeScript source under `src/**` lacks source-mapped coverage, `check` warns with a `NODE_OPTIONS=--enable-source-maps` style hint instead of pretending coverage mapped to source.
- **Focused test evidence** — invariant scenarios are matched against tests aligned to the impacted source by file naming/import hints or explicit `requiredTestPatterns`, not by unrelated repo-global keyword hits. Deterministic lexical support also has to come from one assertion-bearing focused test case, not from stitching happy-path and failure-path keywords across separate tests in the same file or relying on setup-only non-asserting cases. That evidence is deterministic lexical alignment unless the scenario also carries a matching execution witness artifact.
- **Execution-backed witnesses** — when you have a narrow runtime proof command, `ts-quality witness test ... -- <command>` can generate a scoped execution witness artifact under `.ts-quality/witnesses/` so invariant support can graduate from `lexically-supported` to `supported` without hand-authoring JSON. For recurring scenarios, the same witness command/output can now be declared directly on the invariant scenario so `ts-quality check` auto-generates it for impacted scope.

## Materialized runtime config

`materialize` exports the current data-only config and repo-local support modules into canonical runtime JSON under `.ts-quality/materialized/` so later checks can run from boring generated artifacts instead of author-authored module files.
Any configured diff input is copied into a reserved `.ts-quality/materialized/inputs/` subtree so user filenames cannot overwrite canonical artifacts.

```bash
npx ts-quality materialize
npx ts-quality check --config .ts-quality/materialized/ts-quality.config.json
```

## Stability

`ts-quality` is currently **alpha** (`0.x.y`).
Before 1.0, breaking changes are allowed when they improve deterministic evidence, safety, trust-boundary correctness, or contract clarity.
That is not permission for silent drift: intentional breaking changes must still be called out in `CHANGELOG.md`, reflected in affected docs, and backed by tests or validation where appropriate.

One important current example: config and repo-local support modules are treated as **data-only modules**, not executable project code.
Literal exports remain supported across `.ts`, `.js`, `.mjs`, `.cjs`, and `.json`, including computed property names backed by top-level `const` bindings, but runtime expressions and side effects are intentionally rejected.

## Workspace layout

```text
packages/
  evidence-model/
  crap4ts/
  ts-mutate/
  invariants/
  policy-engine/
  governance/
  legitimacy/
  ts-quality/
fixtures/
examples/
docs/
.github/workflows/
```

## Development

```bash
npm run build
npm run typecheck
npm run lint
npm test
npm run sample-artifacts
npm run smoke
npm run verify
```

The root `Justfile` is a thin standard surface over the same npm scripts: `just help`, `just test`, `just check` (script typecheck, lint, then tests), `just build`, `just lint`, `just ci` (exactly `npm run verify`), `just doctor` (the non-failing `loop-doctor` diagnostic), `just run <args>` (the built CLI, for example `just run --version`) and `just loop-<phase>` for the loop phases. There is no `just fmt` (no formatter is configured) and no `just dev` (no watch or server mode). The npm scripts stay the validation owners, and `npm run verify` stays the root gate.

`npm test` now runs the full `test/*.test.mjs` surface before exiting so one early failure does not hide later regressions. Failing runs also write a compact deterministic summary to `.ts-quality/test-runner/failure-summary.json`, which is cleared before a clean passing run so stale failure state does not linger. For local debugging when you explicitly want the old stop-on-first-failure behavior, set `TS_QUALITY_TEST_RUNNER_FAIL_FAST=1`. Each run gives its test files their own `TMPDIR` under `~/.cache/ts-quality/test-runner/run-*` and removes it when the run ends, pass or fail. Run directories left by an interrupted run are pruned after a day. Set `TS_QUALITY_TEST_RUNNER_KEEP_TEMP=1` to keep a run's temp files for debugging; the runner prints where they are.

## Repo task workflow (AK)

Live repo task state stays in Agent Kernel (`ak`).
Use `ak` as the canonical entrypoint for readiness, claims, dependencies, and completion state.

```bash
ak --doctor
ak task ready --format json | jq '.[] | select(.repo == env.PWD)'
ak task list --format json --verbose | jq '.[] | select(.repo == env.PWD and (.id == 181 or .id == 182))'
ak task claim 182 --agent "session-$PI_SESSION_ID"
```

## Repo-local handoff sync

The AK DB is the sole work authority (`ak task ...`); no checked-in work-items projection exists. `docs/project/*` and `next_session_prompt.md` remain manually curated downstream handoff surfaces.
Use the handoff helper to keep the direction state reconciled against AK without treating those docs as the live queue.

```bash
npm run handoff:sync
npm run handoff:check
```

`npm run handoff:sync` checks and exports AK-native direction state read-only (`ak direction check`, then `ak direction export`). It does not import retired markdown direction files or repair canonical state automatically; failed direction reconciliation requires an owner-authorized AK change.
`npm run handoff:check` fails closed when the direction state drifts from AK, but it is only a repo-local drift check: it does **not** replace `ak task *` for live queue truth or CI/job status for live automation truth.

## Verification artifacts and guardrails

```bash
npm run verify
npm run verify:ci
```

`npm run verify` is the repo-root verification gate and refreshes the generator-owned verification artifacts.
`npm run verify:ci` reruns that gate without reinstalling dependencies and fails if `VERIFICATION.md` or `verification/verification.log` drift from what `scripts/verify.mjs` would emit.
Those files are deterministic checked-in reference artifacts for the latest recorded successful verification snapshot, not a replacement for rerunning verify or checking live CI/job status when current correctness matters.

## Sample artifacts

Generated sample artifacts live under `examples/artifacts/governed-app/` after `npm run sample-artifacts`, including concise operator surfaces like `pr-summary.md`, `check-summary.txt`, `plan.txt`, `govern.txt`, legitimacy-facing outputs such as `attestation.verify.txt`, `authorize.release-bot.json`, `authorize.maintainer-approved.json`, and the human-readable amendment summary `amend.txt`.
The sample generation flow is idempotent over the checked-in bundle: `npm run verify` reruns `sample-artifacts` twice and fails if the second pass changes the reviewed examples.
Keep `run.json`, authorization decision artifacts, paired bundle artifacts, and amendment JSON authoritative; the reviewed sample text/JSON surfaces are there to make the shipped operator path inspectable without inventing a second legitimacy authority.
The generated `verification/verification.log` is intentionally sanitized for volatile duration fields, so it stays reviewable and stable across equivalent runs rather than acting as a byte-for-byte raw transcript.

## Why it is explainable

Every score, block, waiver, attestation, override, and amendment connects back to explicit evidence:

- changed files and diff hunks
- coverage and CRAP hotspots
- mutation survivors and killed mutants
- invariant impact and missing-test obligations
- constitutional rules and governance findings
- agent grants, attestation claims, approvals, and overrides

## Credits

This project builds on ideas and prior work that deserve explicit credit:

- **Robert C. Martin / Uncle Bob** — CRAP as a practical way to reason about risk in code change. Twitter: [@unclebobmartin](https://twitter.com/unclebobmartin)
- **`crap4clj`** — prior CRAP-oriented tooling work: https://github.com/unclebob/crap4clj
- **`clj-mutate`** — prior mutation-testing tooling work: https://github.com/unclebob/clj-mutate
- **`pi-mono` by badlogic** — agent tooling and operating-model influence: https://github.com/badlogic/pi-mono
