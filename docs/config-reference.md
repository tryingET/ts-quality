---
summary: "Configuration reference for ts-quality.config.* inputs and defaults."
read_when:
  - "When editing ts-quality configuration"
  - "When checking supported config keys and defaults"
type: "reference"
---

# Config reference

`ts-quality.config.*` may be `.ts`, `.js`, `.mjs`, `.cjs`, or `.json`.
For code-like file types (`.ts`, `.js`, `.mjs`, `.cjs`), the module must stay **data-only**: export a literal object/array shape built from literals, arrays, objects, spreads, computed property names backed by top-level `const` bindings, and top-level `const` bindings that resolve to data. Executable expressions such as function calls, property access into runtime objects, or imperative module bodies are rejected.

> `ts-quality` is still in alpha. Config semantics may change before 1.0 when needed to improve deterministic evidence, safety, trust-boundary correctness, or contract clarity. When that happens, the break should be called out in `CHANGELOG.md` and reflected here.

```ts
export default {
  sourcePatterns: ['src/**/*.ts', 'src/**/*.tsx', 'src/**/*.js', 'src/**/*.jsx', 'src/**/*.mjs', 'src/**/*.cjs'],
  testPatterns: [
    'test/**/*.js', 'test/**/*.mjs', 'test/**/*.cjs', 'test/**/*.ts', 'test/**/*.tsx',
    'tests/**/*.js', 'tests/**/*.mjs', 'tests/**/*.cjs', 'tests/**/*.ts', 'tests/**/*.tsx',
    '**/*.test.js', '**/*.test.mjs', '**/*.test.cjs', '**/*.test.ts', '**/*.test.tsx',
    '**/*.spec.js', '**/*.spec.mjs', '**/*.spec.cjs', '**/*.spec.ts', '**/*.spec.tsx'
  ],
  coverage: {
    lcovPath: 'coverage/lcov.info',
    generateCommand: ['node', '--test', '--experimental-test-coverage', '--test-reporter=lcov', '--test-reporter-destination=coverage/lcov.info'],
    generateWhenMissing: true,
    generateTimeoutMs: 60000
  },
  mutations: {
    testCommand: ['node', '--test'],
    coveredOnly: true,
    timeoutMs: 15000,
    maxSites: 25,
    // Optional: maxDurationMs: 600000, targets: ['symbol:src/auth.ts#function:refresh'],
    runtimeMirrorRoots: ['dist']
  },
  policy: {
    maxChangedCrap: 30,
    minMutationScore: 0.8,
    minMergeConfidence: 70
  },
  changeSet: {
    files: ['src/auth/token.js'],
    diffFile: 'changes.diff'
  },
  invariantsPath: '.ts-quality/invariants.ts',
  constitutionPath: '.ts-quality/constitution.ts',
  agentsPath: '.ts-quality/agents.ts',
  approvalsPath: '.ts-quality/approvals.json',
  waiversPath: '.ts-quality/waivers.json',
  overridesPath: '.ts-quality/overrides.json',
  attestationsDir: '.ts-quality/attestations',
  trustedKeysDir: '.ts-quality/keys'
};
```

## Coverage generation

`coverage.lcovPath` defaults to `coverage/lcov.info`. If that file is missing during `check` and `coverage.generateCommand` is configured, `check` first creates the parent directory for `coverage.lcovPath`, then runs the command from the repo root, requires it to pass, requires `coverage.lcovPath` to exist afterward, and parses the generated LCOV before CRAP, mutation, invariant, and governance evaluation. The run artifact records an additive `coverageGeneration` receipt, stdout plus `check-summary.txt` show the generation status, and the run directory also receives `coverage-generation.json` / `coverage-generation.txt` sidecars.

Supported keys:

- `coverage.lcovPath: string` — repo-local LCOV path, default `coverage/lcov.info`.
- `coverage.generateCommand: string[]` — optional repo-local command to create missing LCOV.
- `coverage.generateWhenMissing: boolean` — defaults to `true`; set `false` to document the command without allowing automatic generation.
- `coverage.generateTimeoutMs: number` — defaults to `60000`. `coverage.generateCommand` runs under the same process-group supervisor as `mutations.testCommand` (see `mutations.timeoutMs` below), so a timed-out coverage run leaves no workers behind.

If `generateCommand` is configured and fails, or if it passes without creating the expected LCOV file, `check` fails closed instead of silently continuing with empty coverage evidence. Choose the command the same way you choose witness proof commands: prefer a target-repo script that runs the relevant tests and writes LCOV, and put any required build step before the command or inside the script when tests execute built output. For TypeScript repos whose LCOV reports built files such as `dist/**/*.js` while changed files are under `src/**/*.ts`, enable source-map coverage mapping (for example `NODE_OPTIONS=--enable-source-maps`) or otherwise configure coverage to map back to `src/**`; `check` now emits an analysis warning when it detects built-output coverage without changed-source coverage.

## Materialized runtime config

`ts-quality materialize` exports the currently loaded config/support data into canonical JSON runtime artifacts under `.ts-quality/materialized/` by default.
The generated `ts-quality.config.json` rewrites support-file paths (for example invariants, constitution, agents, approvals, waivers, overrides) to point at the exported JSON so later commands can run from materialized runtime inputs.
If a diff file is configured, it is copied into a reserved `.ts-quality/materialized/inputs/` subtree so user-supplied filenames cannot overwrite canonical materialized artifacts:

```bash
npx ts-quality materialize
npx ts-quality check --config .ts-quality/materialized/ts-quality.config.json
```

## Invariant witness generation

Invariant scenarios live in the separate invariants file, but `check` can now auto-generate execution-backed witness artifacts when a scenario declares:

- `executionWitnessCommand: string[]`
- `executionWitnessOutput: string`
- optional `executionWitnessTestFiles: string[]` — declare all relevant test/runtime inputs whose bytes must be bound; an omitted list does not certify an undeclared test corpus
- optional `executionWitnessTimeoutMs: number` (the witness command, from `check`, `witness refresh` or `witness test`, runs under the same process-group supervisor as `mutations.testCommand`)
- optional `executionWitnessPatterns: string[]` (defaults to `[executionWitnessOutput]` when auto-generation is configured; otherwise `check` discovers manual witnesses under `.ts-quality/witnesses/**/*.json`)

`sourceFiles` are intentionally **not** configured here; they are inferred from the impacted invariant scope at runtime so the witness command stays downstream of the same changed-scope truth used by invariant evaluation. Since 0.7.0, generated witnesses include content/execution bindings and evaluation checks current digests plus configured command/tests/timeout. Legacy unbound witnesses require regeneration; see `docs/invariant-dsl.md`.

Example inside `.ts-quality/invariants.ts`:

```ts
export default [{
  id: 'auth.refresh.validity',
  title: 'Refresh token validity',
  description: 'Expired refresh tokens must never authorize access.',
  severity: 'high',
  selectors: ['path:src/auth/**', 'symbol:isRefreshExpired'],
  scenarios: [{
    id: 'expired-boundary',
    description: 'exact expiry boundary denies access',
    keywords: ['active token before expiry allows access'],
    failurePathKeywords: ['exact expiry boundary denies access'],
    executionWitnessCommand: ['node', '--test', 'test/token.test.js'],
    executionWitnessOutput: '.ts-quality/witnesses/auth-refresh-expired-boundary.json',
    executionWitnessTestFiles: ['test/token.test.js'],
    executionWitnessTimeoutMs: 5000,
    expected: 'deny'
  }]
}];
```

`check` runs that command for impacted scenarios, writes the witness under the configured repo-local output path, writes a sibling `.receipt.json` execution receipt sidecar, then lets invariant evaluation consume it as execution-backed support. Manual witnesses written under `.ts-quality/witnesses/**/*.json` are also consumed by `check` without scenario config duplication when they match invariant id, scenario id, pass status, and impacted source scope; use explicit `executionWitnessPatterns` only for non-default witness locations or narrower matching. Choose `executionWitnessCommand` the same way you choose the command after manual `witness test --`: prefer a module-level target-repo proof command tied to `executionWitnessTestFiles`, use repo-global `npm test` only as baseline evidence when it cannot focus the slice, and wrap long TypeScript/source-mode loader commands in a repo-local npm script. If the command imports built output, put the target repo build in the CI stage before witness refresh/check. The repo-native pre-refresh surface is `npx ts-quality witness refresh` (or `npm run witness:refresh --silent` from this repo), which runs the same configured impacted witness commands before `check` when you want that stage to stay explicit in CI. Keep first-invariant authoring guidance in `docs/adoption/first-invariant-witness-authoring.md`; keep the witness artifact/receipt semantics in `docs/invariant-dsl.md`; keep CI staging guidance in `docs/ci-integration.md`.

## Notes

- `ts-quality check` now requires explicit changed scope. Provide CLI `--changed <a,b,c>`, configure `changeSet.files`, or configure a `changeSet.gitRange` or `changeSet.diffFile` that yields at least one changed hunk. If no changed files or hunks are available, `check` fails closed instead of silently widening to the whole repo.
- `changeSet.files` scopes merge confidence to changed code.
- `changeSet.gitRange` (since AK11680, unreleased) makes ts-quality generate the diff itself instead of reading a consumer-made `diffFile`: `gitRange: { base: 'origin/main' }` diffs `base` against the worktree, so committed and uncommitted edits share one coordinate system; `gitRange: { base, head }` diffs `base..head` and refuses unless `head` is the checked-out `HEAD` and no analyzed source file differs from it. ts-quality runs `git -c core.quotePath=false -c color.ui=never -c diff.noprefix=false -c diff.renames=true -c diff.relative=false diff -U0 --no-ext-diff --no-textconv --no-color --src-prefix=a/ --dst-prefix=b/ --diff-filter=ACMR --diff-algorithm=myers --inter-hunk-context=0 --relative <base> [<head>] -- .` from `--root` (ignoring `GIT_DIFF_OPTS` and `GIT_EXTERNAL_DIFF`), so user git settings cannot change the patch, and keeps only the regions of analyzed source files (`sourcePatterns` minus `testPatterns`). Changed-line semantics are the same as for `diffFile` below. `run.json` `analysis.changeSource` records the configured and resolved base, the configured head, the checked-out `headCommit`, `target` (`worktree` or `head`), the git version, the git arguments and `patchDigest` (the whole patch, before filtering). Setting both `gitRange` and `diffFile` is a config error; a `base` or `head` that starts with `-` or does not name a commit is refused. Untracked files are not in the diff; list them in `changeSet.files`. Decision: `docs/decisions/2026-12-25-ts-quality-owns-diff-generation.md`.
- `changeSet.diffFile` adds diff-hunk precision and also contributes changed file identities when `changeSet.files` is omitted, so diff-only runs stay anchored to the exact changed files instead of widening back to whole-file analysis. Changed lines are defined as **added or modified new-side lines** (`+` lines in unified diff hunks): unchanged context lines are excluded, pure deletions emit empty-interval `kind: "deletion"` anchors (which mark only strictly-enclosing functions changed in CRAP and yield zero mutation sites without widening to whole-file scope), and rename-only/mode-only diffs emit zero-line `kind: "metadata"` regions. Synthetic header-only hunks (for example `@@ -0,0 +1,N @@` without a body) retain their header range for compatibility.
- `check` compares `+` text against discovered source files at the new-side line numbers. A disagreement (including a line past EOF) emits `diff-source-mismatch` in `run.json` → `analysisWarnings`, once per `@@` hunk, naming the first mismatching region (`hunkId`) and line. CRLF and LF are equivalent; spaces and real blank lines count. The final newline is optional. No text comparison is made for synthetic header-only hunks, deletions, metadata, or files outside analyzed source. This is advisory: no regions move or disappear, no patch text is stored in the warning, and policy is unchanged. For mixed committed and local edits, generate one diff from the merge base to the worktree.
- A nonempty scope where every changed file has regions and every region is `deletion` or `metadata` has no new line to mutate. With no results, `verdict.mutationEvidence` is `not-applicable`: neither `policy.minMutationScore` nor the corresponding risk-rule threshold applies. The baseline command and unrelated checks still apply. One added line anywhere, a whole-file change without regions, or an empty diff cannot qualify. Filtering all sites out is not an exemption.
- `mutations.testCommand` must pass on the unmutated baseline before mutation pressure is trusted, and it must contain at least one executable argument.
- For `.ts` / `.js` / `.mjs` / `.cjs` config and repo-local support files, only data-only module syntax is supported. If you need dynamic values, compute them outside the config file and write the resolved data into the config explicitly.
- Mutation cache reuse is keyed by a deterministic execution fingerprint that includes the effective execution environment after inherited nested test-runner recursion context is stripped, so test-corpus drift or runner-context leakage invalidates stale manifest entries.
- `mutations.timeoutMs` bounds each baseline and mutant run of `mutations.testCommand`. On POSIX hosts the command runs as the leader of its own process group under a small supervisor, and the whole group is killed and awaited when the command ends, times out, or ts-quality is interrupted (Ctrl-C) or killed. Workers that a test runner leaves behind (for example vitest fork workers under `npm test`) therefore do not outlive the run. A process that starts its own session or process group leaves the group and is not reached. On Windows the command runs directly, as before.
- `mutations.coveredOnly` focuses on covered lines. When a file or line has no LCOV evidence, it is treated as uncovered rather than mutated optimistically.
- `mutations.targets` (optional, since 0.8.0) narrows mutation inside the changed scope to explicit targets: `file:<path>`, `span:<path>:<start>-<end>`, `symbol:<path>#<kind:name>[@<start>-<end>]` (the CRAP symbol, for example `symbol:src/auth.ts#function:refresh`) or `site:<id>` from a preview. A symbol target owns only the sites whose innermost enclosing function is that function, so it never mutates nested or neighboring functions; anonymous names such as `arrow:<anonymous@6>` work as is, and a trailing `@<start>-<end>` disambiguates duplicates. Targets resolve against current source and are unresolved when the identity is missing or renamed (`not-found`), `ambiguous`, `stale-span`, `stale-site`, `not-a-source-file`, `outside-changed-scope`, or selects nothing eligible (`no-eligible-sites`: outside the changed hunks, uncovered or nested only). `check` refuses unresolved `--mutation-targets` before it reserves the run id or runs any command; configured targets are refused after coverage generation but before any witness or mutant command. `check --mutation-targets "<spec>;<spec>"` overrides the configured list; an empty list is rejected. Inspect targets with `ts-quality mutations preview`.
- `mutations.maxSites` caps selected sites using deterministic stratified round-robin across `(filePath asc, region startLine asc)` (or top-level enclosing functions when no diff regions exist). File paths sort by UTF-16 code unit, not host locale. Function strata include the zero-based start offset so same-line siblings get separate turns in source order. Cut sites are listed as `budget-sites` exclusions in `run.json` `mutationSelection`, which also records per-site `stratum` in `selected` and `{ total, sampled }` in `strata`. When `sampled < total`, `mutations preview`, `check`, `explain`, and `report` emit an explicit `unsampled-mutation-strata` warning so a passing kill count cannot hide unsampled hunks or functions.
- `mutations.maxDurationMs` (optional, since 0.8.0) stops launching new mutants once mutant execution has run this long; the first mutant always runs. Every selected site left unrun becomes an `error` result with `errorKind: "budget"`: incomplete evidence that blocks the verdict, is never cached and never counts as killed.
- `mutations.runtimeMirrorRoots` tells mutant runs which built-runtime roots should mirror mutated sources into executable runtime trees (default: `['dist']`). JS sources are copied directly; TS/TSX sources are transpiled before being written into matching runtime mirror files. Use this when tests execute built output from `dist`, `lib`, `build`, or another runtime tree. The mirror root replaces the source path's `src` segment, so `packages/api/src/token.ts` maps to `packages/api/dist/token.js` with `runtimeMirrorRoots: ['dist']`. Root-level source files are also mirrored into matching built roots such as `dist/index.js`. In workspaces, pair this with source-map LCOV that reports authored package source and a hunk-scoped `changeSet.diffFile` when validating complex monorepo slices. See `docs/adoption/2026-05-06-complex-typescript-monorepo-source-map-validation-pilot.md` for a practical pilot checklist.
- `policy` defines default merge gates before constitutional rules add domain-specific constraints. Values are range-checked when config is loaded: `maxChangedCrap >= 0`, `0 <= minMutationScore <= 1`, and `0 <= minMergeConfidence <= 100`.
- Path-bearing analysis inputs (`coverage.lcovPath`, `changeSet.files`, `changeSet.diffFile`, `mutations.runtimeMirrorRoots`) and config/support artifact paths (`invariantsPath`, `constitutionPath`, `agentsPath`, `approvalsPath`, `waiversPath`, `overridesPath`, `attestationsDir`, `trustedKeysDir`) are canonicalized to repo-local paths. Invariants also canonicalize execution witness output/test-file paths and reject witness outputs that escape `--root`. Paths that escape `--root`, including symlink escapes, are rejected. `coverage.generateCommand` is an explicit command array rather than a path-bearing input; use a repo-local npm script when the generation command is long or target-specific.
- The default `testPatterns` intentionally include both `test/**` and `tests/**` trees plus colocated `*.test.*` / `*.spec.*` files for JS and TS variants.
- CLI commands that load config (`check`, `plan`, `govern`, `authorize`, `amend`) accept `--config <file>` when you need a nonstandard config filename.
- Downstream run-reading commands (`explain`, `report`, `plan`, `govern`, `authorize`) accept `--run-id <id>` when you need an exact persisted run instead of the repo-local latest pointer. `check` snapshots the decision control plane (schema version, config digest, policy defaults, constitution rules, agent grants, and support-path bindings), so later decision surfaces keep using that run-bound snapshot, reject unsupported or malformed snapshot schemas with a re-run instruction, and refuse the request if the analyzed changed files or snapped config / constitution / agents drift after `check`.
