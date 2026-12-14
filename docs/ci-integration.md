---
summary: "Recommended CI sequence for building evidence and running ts-quality checks."
read_when:
  - "When wiring ts-quality into CI"
  - "When checking prerequisites for meaningful automated runs"
type: "how-to"
---

# CI integration

This guide is for **target repositories** using the published `ts-quality` package. If you are developing `ts-quality` itself, use the source-tree fixture commands in the final section instead.

CI should keep three habits explicit:

1. changed scope is supplied by one `--changed <a,b,c>` value or a configured diff file,
2. every new check has a unique `--run-id` (stable only for its downstream projections), and
3. downstream projections read that same run id instead of ambient `.ts-quality/latest.json`.

## Agent/CI command consumption matrix

| Need | Command shape | Machine-readable surface | Scope/run binding |
|---|---|---|---|
| First-contact setup diagnostics | `ts-quality doctor --machine --changed "$CHANGED_SCOPE"` | compact line protocol (`TSQ_DOCTOR_MACHINE_V1`) | changed scope is one comma-separated value |
| Artifact retention planning | `ts-quality retention --machine` | compact line protocol (`TSQ_RETENTION_PLAN_V1`) | read-only projection; no run id |
| Evidence-producing review run | `ts-quality check --changed "$CHANGED_SCOPE" --run-id "$RUN_ID"` | durable run artifacts under `.ts-quality/runs/<run-id>/` | one changed-scope value plus explicit run id |
| Structured report projection | `ts-quality report --run-id "$RUN_ID" --json` | structured JSON projection | same reviewed run id |
| Human-readable review projections | `explain`, `plan`, `govern` with `--run-id "$RUN_ID"` | stdout text | same reviewed run id |
| Legitimacy decision | `authorize --agent <agent> --run-id "$RUN_ID"` | run-bound decision/bundle artifacts | same reviewed run id |
| Attestation verification | `attest verify ... --json` | structured JSON verification record | subject/attestation paths bind the reviewed artifact |

There is no global `--json` or `--machine` flag. Strict option validation rejects unsupported flags and duplicate value options, so agents should consult `docs/cli-command-manifest.json` before synthesizing command lines.

## Target-repo CI recipe

Example package scripts in the target repo:

```json
{
  "scripts": {
    "quality": "npm run build --silent && npm run test:coverage --silent",
    "test:coverage": "mkdir -p coverage && node --test --experimental-test-coverage --test-reporter=lcov --test-reporter-destination=coverage/lcov.info",
    "screening:doctor": "ts-quality doctor --config ts-quality.config.json --machine",
    "screening:witness-refresh": "ts-quality witness refresh --config ts-quality.config.json",
    "screening:check": "ts-quality check --config ts-quality.config.json",
    "screening:report": "ts-quality report --json"
  }
}
```

Example CI step:

```bash
set -euo pipefail

CHANGED_SCOPE="${TSQ_CHANGED_SCOPE:-src/auth/token.ts}"
RUN_ID="${TSQ_RUN_ID:-ci-${GITHUB_SHA:-local}-${GITHUB_RUN_ID:-$(date +%s%N)}-${GITHUB_RUN_ATTEMPT:-1}}"

npm ci
npm run quality --silent

npx ts-quality doctor --config ts-quality.config.json --machine --changed "$CHANGED_SCOPE"
npx ts-quality witness refresh --config ts-quality.config.json --changed "$CHANGED_SCOPE"
npx ts-quality check --config ts-quality.config.json --changed "$CHANGED_SCOPE" --run-id "$RUN_ID"
npx ts-quality report --run-id "$RUN_ID" --json > ".ts-quality/runs/$RUN_ID/report.projected.json"
npx ts-quality explain --run-id "$RUN_ID"
npx ts-quality govern --run-id "$RUN_ID"

# Commands can succeed while the quality decision fails. Enforce the artifact explicitly.
node --input-type=module - "$RUN_ID" <<'TSQ_CHECK_ASSERT'
import fs from 'node:fs';
import assert from 'node:assert/strict';
const runId = process.argv[2];
const report = JSON.parse(fs.readFileSync(`.ts-quality/runs/${runId}/report.projected.json`, 'utf8'));
assert.equal(report.runId, runId, 'wrong reviewed run');
assert.equal(report.decisionContext?.projection, 'projected', 'expected a current projection');
assert.deepEqual(report.decisionContext?.drift, [], 'reviewed inputs drifted');
assert.equal(report.verdict?.outcome, 'pass', 'quality verdict blocks CI');
assert.ok(Array.isArray(report.governance), 'missing governance evidence');
assert.equal(report.governance.filter((finding) => finding.level === 'error').length, 0, 'governance blocks CI');
TSQ_CHECK_ASSERT
```

Use a comma-separated changed scope for multiple files:

```bash
npx ts-quality check --changed "src/a.ts,src/b.ts" --run-id "$RUN_ID"
```

Do not pass repeated `--changed` options such as `--changed src/a.ts --changed src/b.ts`; strict CLI validation rejects duplicate value options. Prefer a repo-generated diff file in `ts-quality.config.json` when CI needs exact hunk-level scope.

Upload the run directory as the CI artifact:

```text
.ts-quality/runs/<run-id>/
```

The immutable source of truth is `run.json`. Markdown, stdout, `report --json`, authorization files, and next-evidence-action sidecars are projections or run-bound decision records.

A zero process exit from `check`, `govern`, or `authorize` means the command completed, **not** that the decision approved the change. The assertion above deliberately requires a passing verdict and no blocking governance or drift. Repos may adopt a different explicit decision policy, but must not replace it with `set -e` alone. Use a new run id on every retry or follow-up check; never overwrite the evidence behind earlier approvals. Reserved ids remain unavailable after an interrupted/failed check.

## Coverage and TypeScript runtime parity

`ts-quality check` is strongest when LCOV already exists. If CI does not produce LCOV as a separate step, configure `coverage.generateCommand` so `check` creates the LCOV parent directory, runs the repo-local coverage command when LCOV is missing, fails closed on generation errors, and records the generation receipt in `run.json` plus `coverage-generation.json` / `coverage-generation.txt` sidecars.

For TypeScript projects that execute built output, make source-map coverage explicit, for example:

```bash
NODE_OPTIONS=--enable-source-maps node --test --experimental-test-coverage --test-reporter=lcov --test-reporter-destination=coverage/lcov.info
```

Keep screening on authored `src/**`, configure `mutations.runtimeMirrorRoots` for built runtime roots such as `dist` (for example, `packages/api/src/token.ts` mirrors to `packages/api/dist/token.js` when the mirror root is `dist`), and make the mutation test command build before testing when needed.

For complex workspaces, hide package-manager filters and custom loader details in repo-local scripts before invoking `ts-quality`. The CI contract should still pass one explicit changed scope or configured diff file, one stable run id, source-map LCOV that names authored package source, and package-focused build/test commands. A practical validation checklist lives in `docs/adoption/2026-05-06-complex-typescript-monorepo-source-map-validation-pilot.md`.

## Witnesses in CI

`witness refresh` is the repo-native CI/operator surface for pre-refreshing configured execution witnesses against the current changed scope before `check`.

For one-off/manual witness proof, keep the command narrow:

```bash
npx ts-quality witness test \
  --invariant auth.refresh.validity \
  --scenario expired-boundary \
  --source-files src/auth/token.ts \
  --test-files test/auth/token.test.ts \
  --out .ts-quality/witnesses/auth-refresh-expired-boundary.json \
  -- npm run test:auth-token --silent
```

A broad repo-global test can be a mutation baseline, but the witness should prove the smallest behavior-bearing scenario you would trust in review.

## Fail-closed handling

A failed run is still useful evidence. Do not widen changed scope or lower policy thresholds to make CI green. Inspect:

- `check-summary.txt` for the concise evidence basis,
- `next-evidence-action.json` for the primary evidence obligation,
- `mutation-remediation.json` when survivors remain,
- `coverage-generation.txt` when coverage generation failed,
- `govern.txt` and `authorize.*.json` when governance or legitimacy blocks.

Turn `nextEvidenceAction` into bounded work rather than broad cleanup:

1. read `.ts-quality/runs/$RUN_ID/next-evidence-action.json`,
2. keep the follow-up inside `primaryAction.suggestedEditFiles` and any named witness/governance/coverage targets,
3. use `next-evidence-action.prompt.md` for LLM handoff or `next-evidence-action.ak-task.json` when the target repo uses task tooling,
4. rerun the target repo quality command plus `check --changed "$CHANGED_SCOPE" --run-id "$NEW_RUN_ID"` for the follow-up review, then bind every projection and new approval to that new run.

Check that mutation evidence is complete for the selected sites, not just that a score exists (runs from 0.8.0 on carry `mutationSelection`):

```bash
jq -e '.mutationSelection.complete == true and .mutationSelection.counts.unobserved == 0' ".ts-quality/runs/$RUN_ID/run.json"
jq -r '.mutationSelection.excluded | group_by(.reason) | map("\(.[0].reason) \(length)") | .[]' ".ts-quality/runs/$RUN_ID/run.json"
```

For 0.9.0 and later, also compare `mutationSelection.strata.sampled` with `total`: complete execution can still omit whole groups under `maxSites`. Inspect `analysisWarnings` for `unsampled-mutation-strata` and `diff-source-mismatch`. If the diff disagrees with source, regenerate it for the checked-out bytes and run `check` with a new id. The warning itself neither moves the regions nor blocks the run.

`complete` describes execution of the selection, not whether mutation evidence was measured. Inspect `verdict.mutationEvidence` in `run.json`: `measured` requires killed or surviving mutants, `missing` signals absent pressure, and `not-applicable` means the changed scope contains only deletion or metadata regions. Do not count `not-applicable` or an absent field in an older packet as measured.

`complete` is false when the baseline failed, a time budget left selected sites unrun, or any selected site ended in an execution error (timeout, signal, spawn) without an assertion verdict. Excluded sites (`outside-changed-hunks`, `uncovered`, `not-targeted`, `nested-function`, `budget-sites`) were never mutation-tested; their absence from `mutations` is not evidence. Before `check`, `ts-quality mutations preview --json` shows the same selection without running anything; it never generates coverage, so with `coveredOnly` and missing LCOV it excludes every site that `check` would first make eligible by generating coverage.

For an ordered view of every open fact, run `ts-quality navigate --run-id "$RUN_ID" --json` (read-only). Keep gating on the exact-run assertions above; the navigation queue explains, it does not decide. After adding an assertion for a survivor, check with a new run id and compare with `navigate --run-id "$NEW_RUN_ID" --intervention-from "$RUN_ID" --intervention-tests <edited test files> --json`; only `observed-kill-after-declared-intervention` sites are cleared.

To hand a run's evidence to a later job or another repository, write a package index and upload exactly the paths it lists:

```bash
npx ts-quality index write --all --run-id "$RUN_ID"
jq -r '.upload.paths[]' .ts-quality/package-index.json   # upload these, keeping their layout (include hidden files)
npx ts-quality index inspect --root "$DOWNLOAD_DIR" --json
```

In the downloaded copy, `references.state` must be `fresh`. Packages with evidence are `source-unavailable`, because the sources were not uploaded. `no-run-evidence` packages carry no evidence at all; package enumeration is not coverage. This repository's `ci.yml` runs that roundtrip with the installed tarball: the `package-index-reader` job reads the uploaded artifact (`scripts/native-package-index-ci.mjs`).

Do not widen changed scope, lower thresholds, or switch to ambient latest-pointer projections to make a failed run green. For examples where high coverage still fails because mutation pressure is weak, see `docs/adoption/negative-path-examples.md`.

## Attestation and authorization

When CI signs or authorizes a run, bind every command to the same run id:

```bash
npx ts-quality attest sign \
  --root . \
  --issuer ci.verify \
  --key-id ci.verify \
  --private-key .ts-quality/keys/ci.verify.pem \
  --subject ".ts-quality/runs/$RUN_ID/verdict.json" \
  --claims ci.tests.passed \
  --out .ts-quality/attestations/ci.tests.passed.json

npx ts-quality attest verify \
  --root . \
  --attestation .ts-quality/attestations/ci.tests.passed.json \
  --trusted-keys .ts-quality/keys \
  --json

npx ts-quality authorize --root . --agent release-bot --run-id "$RUN_ID"

# If authorization is required by CI, enforce its exact-run decision too.
node --input-type=module - "$RUN_ID" <<'TSQ_AUTHORIZE_ASSERT'
import fs from 'node:fs';
import assert from 'node:assert/strict';
const runId = process.argv[2];
const decision = JSON.parse(fs.readFileSync(`.ts-quality/runs/${runId}/authorize.release-bot.merge.json`, 'utf8'));
assert.equal(decision.id, `${runId}:release-bot:merge`, 'wrong authorization target');
assert.equal(decision.evidenceContext?.runId, runId, 'wrong reviewed run');
assert.equal(decision.outcome, 'approve', 'authorization blocks CI');
TSQ_AUTHORIZE_ASSERT
```

`authorize` writes run-bound decision and bundle artifacts under `.ts-quality/runs/<run-id>/`. If the grant, confidence floor, governance state, or attestation binding is insufficient, keep the non-approval result and route human review.

## Developing ts-quality against fixtures

When maintaining this repo from source, fixture commands may use the built CLI directly:

```bash
npm run build --silent
node dist/packages/ts-quality/src/cli.js check --root fixtures/governed-app --run-id fixture-review
node dist/packages/ts-quality/src/cli.js explain --root fixtures/governed-app --run-id fixture-review
node dist/packages/ts-quality/src/cli.js report --root fixtures/governed-app --run-id fixture-review
node dist/packages/ts-quality/src/cli.js govern --root fixtures/governed-app --run-id fixture-review
node dist/packages/ts-quality/src/cli.js authorize --root fixtures/governed-app --agent release-bot --run-id fixture-review
```

Those source-tree commands are repo-development examples, not the preferred target-repo CI shape.
