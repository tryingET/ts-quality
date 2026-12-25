import fs from 'fs';
import path from 'path';
import test from 'node:test';
import assert from 'assert/strict';
import { spawnSync } from 'child_process';
import { repoRoot } from './helpers.mjs';

const expectedEntrypoints = {
  main: 'dist/packages/ts-quality/src/index.js',
  types: 'dist/packages/ts-quality/src/index.d.ts',
  bin: 'dist/packages/ts-quality/src/cli.js',
  exportDefault: './dist/packages/ts-quality/src/index.js',
  exportTypes: './dist/packages/ts-quality/src/index.d.ts'
};

const expectedManifestKeys = [
  'name',
  'version',
  'description',
  'license',
  'repository',
  'homepage',
  'bugs',
  'keywords',
  'dependencies',
  'engines',
  'main',
  'types',
  'exports',
  'bin',
  'files',
  'publishConfig'
];

const expectedTopLevelEntries = [
  'LICENSE',
  'README.md',
  'dist',
  'package.json'
].sort((left, right) => left.localeCompare(right));

const expectedStageRuntimeFilesByPackage = {
  crap4ts: [
    'src/cli.d.ts',
    'src/cli.js',
    'src/cli.js.map',
    'src/index.d.ts',
    'src/index.js',
    'src/index.js.map'
  ],
  'evidence-model': [
    'src/discovery.d.ts',
    'src/discovery.js',
    'src/discovery.js.map',
    'src/index.d.ts',
    'src/index.js',
    'src/index.js.map',
    'src/paths.d.ts',
    'src/paths.js',
    'src/paths.js.map',
    'src/run-store.d.ts',
    'src/run-store.js',
    'src/run-store.js.map',
    'src/text-io.d.ts',
    'src/text-io.js',
    'src/text-io.js.map',
    'src/types-core.d.ts',
    'src/types-core.js',
    'src/types-core.js.map',
    'src/types-governance.d.ts',
    'src/types-governance.js',
    'src/types-governance.js.map',
    'src/types-run.d.ts',
    'src/types-run.js',
    'src/types-run.js.map',
    'src/witness.d.ts',
    'src/witness.js',
    'src/witness.js.map'
  ],
  governance: [
    'src/expression-facts.d.ts',
    'src/expression-facts.js',
    'src/expression-facts.js.map',
    'src/import-collector.d.ts',
    'src/import-collector.js',
    'src/import-collector.js.map',
    'src/import-provenance.d.ts',
    'src/import-provenance.js',
    'src/import-provenance.js.map',
    'src/index.d.ts',
    'src/index.js',
    'src/index.js.map',
    'src/provenance-values.d.ts',
    'src/provenance-values.js',
    'src/provenance-values.js.map'
  ],
  invariants: [
    'src/evaluate.d.ts',
    'src/evaluate.js',
    'src/evaluate.js.map',
    'src/index.d.ts',
    'src/index.js',
    'src/index.js.map',
    'src/support-modes.d.ts',
    'src/support-modes.js',
    'src/support-modes.js.map',
    'src/test-documents.d.ts',
    'src/test-documents.js',
    'src/test-documents.js.map',
    'src/witness-plans.d.ts',
    'src/witness-plans.js',
    'src/witness-plans.js.map'
  ],
  legitimacy: [
    'src/amendments.d.ts',
    'src/amendments.js',
    'src/amendments.js.map',
    'src/authorize.d.ts',
    'src/authorize.js',
    'src/authorize.js.map',
    'src/index.d.ts',
    'src/index.js',
    'src/index.js.map'
  ],
  'policy-engine': [
    'src/evaluate.d.ts',
    'src/evaluate.js',
    'src/evaluate.js.map',
    'src/index.d.ts',
    'src/index.js',
    'src/index.js.map',
    'src/invariant-evidence.d.ts',
    'src/invariant-evidence.js',
    'src/invariant-evidence.js.map',
    'src/reports.d.ts',
    'src/reports.js',
    'src/reports.js.map'
  ],
  'ts-mutate': [
    'src/catalog.d.ts',
    'src/catalog.js',
    'src/catalog.js.map',
    'src/cli.d.ts',
    'src/cli.js',
    'src/cli.js.map',
    'src/execution.d.ts',
    'src/execution.js',
    'src/execution.js.map',
    'src/index.d.ts',
    'src/index.js',
    'src/index.js.map',
    'src/process-group.d.ts',
    'src/process-group.js',
    'src/process-group.js.map',
    'src/runner.d.ts',
    'src/runner.js',
    'src/runner.js.map',
    'src/selection.d.ts',
    'src/selection.js',
    'src/selection.js.map',
    'src/workspace.d.ts',
    'src/workspace.js',
    'src/workspace.js.map'
  ],
  'ts-quality': [
    'src/amend.d.ts',
    'src/amend.js',
    'src/amend.js.map',
    'src/analysis.d.ts',
    'src/analysis.js',
    'src/analysis.js.map',
    'src/attestations.d.ts',
    'src/attestations.js',
    'src/attestations.js.map',
    'src/change-git-range.d.ts',
    'src/change-git-range.js',
    'src/change-git-range.js.map',
    'src/check.d.ts',
    'src/check.js',
    'src/check.js.map',
    'src/cli.d.ts',
    'src/cli.js',
    'src/cli.js.map',
    'src/cli-args.d.ts',
    'src/cli-args.js',
    'src/cli-args.js.map',
    'src/cli-paths.d.ts',
    'src/cli-paths.js',
    'src/cli-paths.js.map',
    'src/cli-usage.d.ts',
    'src/cli-usage.js',
    'src/cli-usage.js.map',
    'src/config.d.ts',
    'src/config.js',
    'src/config.js.map',
    'src/doctor.d.ts',
    'src/doctor.js',
    'src/doctor.js.map',
    'src/evidence-closure.d.ts',
    'src/evidence-closure.js',
    'src/evidence-closure.js.map',
    'src/index.d.ts',
    'src/index.js',
    'src/index.js.map',
    'src/init-retention.d.ts',
    'src/init-retention.js',
    'src/init-retention.js.map',
    'src/legitimacy-commands.d.ts',
    'src/legitimacy-commands.js',
    'src/legitimacy-commands.js.map',
    'src/materialize-adopt.d.ts',
    'src/materialize-adopt.js',
    'src/materialize-adopt.js.map',
    'src/mutation-remediation.d.ts',
    'src/mutation-remediation.js',
    'src/mutation-remediation.js.map',
    'src/navigation.d.ts',
    'src/navigation.js',
    'src/navigation.js.map',
    'src/navigation-git.d.ts',
    'src/navigation-git.js',
    'src/navigation-git.js.map',
    'src/navigation-lineage.d.ts',
    'src/navigation-lineage.js',
    'src/navigation-lineage.js.map',
    'src/package-index.d.ts',
    'src/package-index.js',
    'src/package-index.js.map',
    'src/package-index-schema.d.ts',
    'src/package-index-schema.js',
    'src/package-index-schema.js.map',
    'src/projections.d.ts',
    'src/projections.js',
    'src/projections.js.map',
    'src/render-text.d.ts',
    'src/render-text.js',
    'src/render-text.js.map',
    'src/run-context.d.ts',
    'src/run-context.js',
    'src/run-context.js.map',
    'src/trend.d.ts',
    'src/trend.js',
    'src/trend.js.map',
    'src/witness-commands.d.ts',
    'src/witness-commands.js',
    'src/witness-commands.js.map'
  ]
};

const expectedStagePackageNames = Object.keys(expectedStageRuntimeFilesByPackage).sort();

const expectedStageDirectories = [
  'dist',
  'dist/packages',
  ...expectedStagePackageNames.flatMap((packageName) => [
    `dist/packages/${packageName}`,
    `dist/packages/${packageName}/src`
  ])
].sort((left, right) => left.localeCompare(right));

const expectedStageFiles = [
  'LICENSE',
  'README.md',
  'package.json',
  ...expectedStagePackageNames.flatMap((packageName) => expectedStageRuntimeFilesByPackage[packageName].map((relativePath) => `dist/packages/${packageName}/${relativePath}`))
].sort((left, right) => left.localeCompare(right));

const expectedTarballFiles = expectedStageFiles.map((relativePath) => `package/${relativePath}`).sort((left, right) => left.localeCompare(right));

const expectedInitFiles = [
  'ts-quality.config.ts',
  '.ts-quality/invariants.ts',
  '.ts-quality/constitution.ts',
  '.ts-quality/agents.ts',
  '.ts-quality/approvals.json',
  '.ts-quality/waivers.json',
  '.ts-quality/overrides.json',
  '.ts-quality/keys/sample.pem',
  '.ts-quality/keys/sample.pub.pem'
];

const expectedMaterializedFiles = [
  '.ts-quality/materialized/invariants.json',
  '.ts-quality/materialized/constitution.json',
  '.ts-quality/materialized/agents.json',
  '.ts-quality/materialized/approvals.json',
  '.ts-quality/materialized/waivers.json',
  '.ts-quality/materialized/overrides.json',
  '.ts-quality/materialized/ts-quality.config.json'
];

const expectedInstalledReviewRunArtifacts = [
  '.ts-quality/runs/packaging-installed-review-run/run.json',
  '.ts-quality/runs/packaging-installed-review-run/verdict.json',
  '.ts-quality/runs/packaging-installed-review-run/report.md',
  '.ts-quality/runs/packaging-installed-review-run/pr-summary.md',
  '.ts-quality/runs/packaging-installed-review-run/check-summary.txt',
  '.ts-quality/runs/packaging-installed-review-run/explain.txt',
  '.ts-quality/runs/packaging-installed-review-run/plan.txt',
  '.ts-quality/runs/packaging-installed-review-run/govern.txt',
  '.ts-quality/runs/packaging-installed-review-run/attestation-verify.txt',
  '.ts-quality/runs/packaging-installed-review-run/publication.json'
];

const expectedInstalledCliProofs = {
  checkRequiresScope: {
    outcome: 'fail',
    stderrIncludes: 'Changed scope is required.'
  },
  manualWitness: {
    contentBindingVerified: true,
    staleSourceSupportRejected: true,
    fixture: 'manual-witness-contract',
    story: 'doctor-machine -> manual witness -> check -> report/explain by run id',
    runId: 'public-manual-witness-contract',
    witnessPath: '.ts-quality/witnesses/auth-refresh-expired-boundary.json',
    doctorMachine: {
      header: 'TSQ_DOCTOR_MACHINE_V1',
      recordKinds: ['root', 'config', 'changed', 'files', 'scripts', 'coverage', 'mutation', 'risk', 'recommend'],
      commandArgRecordCount: 3
    },
    evidenceSemantics: 'execution-backed',
    scenarioSupportKind: 'execution-witness',
    nextEvidenceWitnessStatus: 'execution-backed',
    autoRanExecutionWitnesses: false,
    projections: {
      reportByRunId: true,
      explainByRunId: true
    }
  },
  keygen: {
    runId: 'packaging-installed-keygen-run',
    outDir: '.ts-quality/generated-keys',
    keyId: 'packaging-generated',
    stdoutMatchesAbsolutePaths: true,
    created: [
      '.ts-quality/generated-keys/packaging-generated.pem',
      '.ts-quality/generated-keys/packaging-generated.pub.pem'
    ],
    attestationPath: '.ts-quality/attestations/generated-key.json',
    verifiedIssuer: 'ci.generated'
  }
};

const expectedInstalledFixtureBreadth = {
  monorepoBoundary: {
    fixture: 'mini-monorepo',
    runId: 'packaging-installed-mini-monorepo-run',
    changedFiles: ['packages/api/src/consumer.js'],
    outcome: 'fail',
    packageName: 'api-pkg',
    governanceRuleId: 'api-cannot-import-identity',
    governIncludes: [
      'api-cannot-import-identity',
      'API code may not import identity state directly.'
    ]
  }
};

const expectedInstalledReviewSurfaceProofs = {
  report: {
    artifact: '.ts-quality/runs/packaging-installed-review-run/report.md',
    stdoutMatchesArtifact: true,
    stdoutIncludes: ['# ts-quality report']
  },
  explain: {
    artifact: '.ts-quality/runs/packaging-installed-review-run/explain.txt',
    stdoutMatchesArtifact: true,
    stdoutIncludes: ['Reasons:']
  },
  plan: {
    artifact: '.ts-quality/runs/packaging-installed-review-run/plan.txt',
    stdoutIncludes: [
      'Invariant evidence at risk: auth.refresh.validity',
      '1. Tighten tests around surviving mutants'
    ],
    artifactIncludes: [
      'Invariant evidence at risk: auth.refresh.validity',
      '1. [test] Tighten tests around surviving mutants'
    ]
  },
  trend: {
    currentRun: 'packaging-installed-review-trend-run',
    previousRun: 'packaging-installed-review-run',
    stdoutIncludes: [
      'Current run: packaging-installed-review-trend-run',
      'Previous run: packaging-installed-review-run',
      'Invariant evidence at risk: auth.refresh.validity',
      'Evidence semantics: deterministic lexical alignment over focused tests; not execution-backed behavioral proof',
      'Evidence provenance: explicit 3, inferred 1, missing 1',
      'scenario-support [missing; mode=missing]: 0/1 scenario(s) have deterministic lexical support'
    ],
    omitsObligation: true
  },
  runSelection: {
    latestReportRunId: 'packaging-installed-review-trend-run',
    selectedReportRunId: 'packaging-installed-review-run',
    latestAuthorizeOutcome: 'deny',
    latestAuthorizeRunId: 'packaging-installed-review-trend-run',
    selectedAuthorizeOutcome: 'approve',
    selectedAuthorizeRunId: 'packaging-installed-review-run',
    selectedAuthorizeOverride: 'maintainer'
  },
  legacyArtifactCompatibility: {
    runId: 'packaging-installed-legacy-artifact-run',
    version: '0.1.0',
    expectation: [
      'legacy 0.1.0-style packet without additive 0.2.x fields',
      'repo projections tolerate missing optional additive fields'
    ],
    reportJsonRunId: 'packaging-installed-legacy-artifact-run',
    explainIncludes: ['Reasons:'],
    planIncludes: ['Invariant evidence at risk: auth.refresh.validity'],
    governIncludes: ['auth-risk-budget'],
    authorizeOutcome: 'deny',
    authorizeRunId: 'packaging-installed-legacy-artifact-run',
    removedAdditiveFields: [
      'controlPlane',
      'coverageGeneration',
      'analysisWarnings',
      'mutationRemediation',
      'nextEvidenceAction',
      'executionWitnesses',
      'verdict.confidenceBreakdown'
    ]
  },
  runArtifactCompatibility: {
    compatible: {
      legacy010: {
        runId: 'packaging-installed-legacy-artifact-run',
        version: '0.1.0',
        expectation: [
          'legacy 0.1.0-style packet without additive 0.2.x fields',
          'repo projections tolerate missing optional additive fields'
        ],
        reportJsonRunId: 'packaging-installed-legacy-artifact-run',
        explainIncludes: ['Reasons:'],
        planIncludes: ['Invariant evidence at risk: auth.refresh.validity'],
        governIncludes: ['auth-risk-budget'],
        authorizeOutcome: 'deny',
        authorizeRunId: 'packaging-installed-legacy-artifact-run',
        removedAdditiveFields: [
          'controlPlane',
          'coverageGeneration',
          'analysisWarnings',
          'mutationRemediation',
          'nextEvidenceAction',
          'executionWitnesses',
          'verdict.confidenceBreakdown'
        ]
      },
      additive020: {
        runId: 'packaging-installed-additive-artifact-run',
        version: '0.2.0',
        expectation: [
          'current packet with future optional additive fields',
          'repo projections ignore optional fields they do not understand'
        ],
        reportJsonRunId: 'packaging-installed-additive-artifact-run',
        explainIncludes: ['Reasons:'],
        planIncludes: ['Invariant evidence at risk: auth.refresh.validity'],
        governIncludes: ['auth-risk-budget'],
        authorizeOutcome: 'deny',
        authorizeRunId: 'packaging-installed-additive-artifact-run'
      },
      nextEvidenceOptionalFields: {
        runId: 'packaging-installed-next-evidence-compat-run',
        version: '0.2.0',
        expectation: [
          'nextEvidenceAction packet without recent optional sidecar guidance fields',
          'repo projections tolerate missing and future optional next-evidence fields'
        ],
        reportJsonRunId: 'packaging-installed-next-evidence-compat-run',
        explainIncludes: ['Reasons:'],
        planIncludes: ['Invariant evidence at risk: auth.refresh.validity'],
        governIncludes: ['auth-risk-budget'],
        authorizeOutcome: 'deny',
        authorizeRunId: 'packaging-installed-next-evidence-compat-run',
        removedAdditiveFields: [
          'nextEvidenceAction.primaryAction.sidecarSufficiency',
          'nextEvidenceAction.primaryAction.taskManifest.sidecarSufficiency',
          'nextEvidenceAction.primaryAction.taskManifest.guidance',
          'nextEvidenceAction.primaryAction.steps[].enclosingSymbol',
          'nextEvidenceAction.primaryAction.steps[].observableBehavior',
          'nextEvidenceAction.primaryAction.steps[].assertionStrategy',
          'nextEvidenceAction.primaryAction.steps[].maskingRisk'
        ]
      }
    },
    rejected: {
      unsupportedControlPlaneSnapshot: {
        command: 'ts-quality',
        subcommand: 'plan',
        runId: 'packaging-installed-unsupported-snapshot-run',
        exitStatus: 1,
        includes: [
          'Run packaging-installed-unsupported-snapshot-run carries unsupported control-plane snapshot schema 999.',
          'Re-run ts-quality check before trusting downstream decision surfaces.'
        ]
      },
      malformedControlPlaneSnapshot: {
        command: 'ts-quality',
        subcommand: 'authorize',
        runId: 'packaging-installed-malformed-snapshot-run',
        exitStatus: 1,
        includes: [
          'Run packaging-installed-malformed-snapshot-run carries malformed control-plane snapshot schema 1: field configPath must be a non-empty string.',
          'Re-run ts-quality check before trusting downstream decision surfaces.'
        ]
      }
    }
  },
  materializedConfig: {
    configPath: '.ts-quality/materialized/ts-quality.config.json',
    sourceRunId: 'packaging-installed-materialized-source-run',
    runId: 'packaging-installed-materialized-config-run',
    analysisConfigPath: '.ts-quality/materialized/ts-quality.config.json',
    controlPlaneConfigPath: '.ts-quality/materialized/ts-quality.config.json',
    matchesSourceVerdict: true,
    matchesSourceChangedFiles: true,
    matchesSourceGovernance: true,
    governIncludes: [
      'auth-risk-budget',
      'Invariant evidence at risk: auth.refresh.validity'
    ]
  },
  driftDetection: {
    runId: 'packaging-installed-drift-run',
    mutatedFile: 'src/auth/token.js',
    planIncludes: [
      'Run drift detected for packaging-installed-drift-run.',
      'changed file src/auth/token.js:'
    ],
    governIncludes: [
      'Run drift detected for packaging-installed-drift-run.',
      'changed file src/auth/token.js:'
    ],
    authorize: {
      agent: 'maintainer',
      outcome: 'deny',
      runId: 'packaging-installed-drift-run',
      reasonIncludes: 'Repository changed since run',
      bundlePath: '.ts-quality/runs/packaging-installed-drift-run/bundle.maintainer.merge.json',
      decisionPath: '.ts-quality/runs/packaging-installed-drift-run/authorize.maintainer.merge.json'
    }
  },
  releaseBotAuthorize: {
    deniedWithoutOverride: {
      outcome: 'deny',
      missingProof: [],
      verifiedAttestations: 1,
      governIncludes: 'auth-risk-budget'
    },
    approved: {
      agent: 'release-bot',
      outcome: 'approve',
      overrideUsed: 'maintainer',
      runId: 'packaging-installed-review-run',
      bundlePath: '.ts-quality/runs/packaging-installed-review-run/bundle.release-bot.merge.json',
      verifiedAttestations: 1
    }
  }
};

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(repoRoot, relativePath), 'utf8'));
}

function expectedManifestContract() {
  const workspacePackage = readJson('package.json');
  const publicPackage = readJson('packages/ts-quality/package.json');
  return {
    name: publicPackage.name,
    version: publicPackage.version,
    description: publicPackage.description,
    license: publicPackage.license,
    repository: publicPackage.repository,
    homepage: publicPackage.homepage,
    bugs: publicPackage.bugs,
    keywords: publicPackage.keywords,
    dependencies: publicPackage.dependencies,
    engines: workspacePackage.engines,
    main: 'dist/packages/ts-quality/src/index.js',
    types: 'dist/packages/ts-quality/src/index.d.ts',
    exports: {
      '.': {
        types: './dist/packages/ts-quality/src/index.d.ts',
        default: './dist/packages/ts-quality/src/index.js'
      },
      './package.json': './package.json'
    },
    bin: {
      'ts-quality': 'dist/packages/ts-quality/src/cli.js'
    },
    files: [
      'dist/**/*',
      'README.md',
      'LICENSE'
    ],
    publishConfig: {
      access: 'public'
    }
  };
}

test('staged tarball smoke hardens staged manifest and file-boundary contract plus packaged CLI/API proof points from a fresh temp project', () => {
  const result = spawnSync('npm', ['run', 'smoke:packaging', '--silent'], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);

  const summary = JSON.parse(result.stdout);
  assert.equal(summary.packageName, 'ts-quality');
  const manifestContract = expectedManifestContract();
  assert.equal(summary.version, manifestContract.version);
  assert.equal(summary.stageDir, '.ts-quality/npm/ts-quality/package');
  assert.match(summary.tarball, /^\.ts-quality\/npm\/ts-quality\/tarballs\/ts-quality-.*\.tgz$/);
  assert.deepEqual(summary.readme, {
    startsWithFrontmatter: false,
    heading: '# ts-quality',
    containsVersionedHeading: false
  });
  assert.deepEqual(summary.entrypoints, expectedEntrypoints);
  assert.deepEqual(Object.keys(summary.manifest).sort(), [...expectedManifestKeys].sort());
  assert.deepEqual(summary.manifest, manifestContract);
  assert.deepEqual(readJson(`${summary.stageDir}/package.json`), manifestContract);
  assert.deepEqual(summary.topLevelEntries, expectedTopLevelEntries);
  assert.deepEqual(summary.directories, expectedStageDirectories);
  assert.deepEqual(summary.stagedFiles, expectedStageFiles);
  assert.deepEqual(summary.tarballFiles, expectedTarballFiles);
  assert.deepEqual(summary.cli.publicContract.checks.map((check) => check.id), ['version', 'help', 'doctor-help', 'doctor-machine']);
  assert.equal(summary.cli.publicContract.checks.find((check) => check.id === 'version')?.details.version, manifestContract.version);
  assert.equal(summary.cli.publicContract.checks.find((check) => check.id === 'help')?.details.header, 'ts-quality commands:');
  assert.equal(summary.cli.publicContract.checks.find((check) => check.id === 'doctor-help')?.details.flag, '--machine');
  assert.equal(summary.cli.publicContract.checks.find((check) => check.id === 'doctor-machine')?.details.header, 'TSQ_DOCTOR_MACHINE_V1');
  assert.equal(summary.cli.publicContract.checks.find((check) => check.id === 'doctor-machine')?.details.commandField, 'command_arg');
  assert.deepEqual(summary.cli.initCreated, expectedInitFiles);
  assert.equal(summary.cli.materializedConfig, '.ts-quality/materialized/ts-quality.config.json');
  assert.deepEqual(summary.cli.checkRequiresScope, expectedInstalledCliProofs.checkRequiresScope);
  assert.deepEqual(summary.cli.manualWitness, expectedInstalledCliProofs.manualWitness);
  assert.deepEqual(summary.cli.keygen, expectedInstalledCliProofs.keygen);
  // The installed package exposes the inert preview and refuses stale targets before writing a run.
  assert.deepEqual(summary.cli.mutationSelection, {
    target: 'symbol:src/auth/token.js#function:canUseRefreshToken',
    preview: { executed: false, targetStatus: 'resolved', selectedSites: 3, projectUnchanged: true },
    staleTarget: { refused: true, includes: 'Mutation target(s) unresolved', runWritten: false },
    targetedRun: { runId: 'packaging-installed-targeted-run', selected: 3, complete: true, allExecuted: true }
  });
  // The installed package records the mutation execution context and serves the read-only navigation.
  assert.deepEqual(summary.cli.navigation, {
    runId: 'packaging-installed-navigation-run',
    mutationContextRecorded: true,
    version: '1',
    kind: 'ts-quality-navigation',
    derived: true,
    primaryActionUnchanged: true,
    queueHasBlockingItem: true,
    projectUnchanged: true
  });
  // The installed CLI writes the package index, reads an uploaded copy back, and the installed API types compile.
  assert.deepEqual(summary.cli.packageIndex, {
    runs: ['ci-api-run', 'ci-web-run'],
    references: 'fresh',
    packages: ['.: no-run-evidence', 'packages/api: source-unavailable', 'packages/web: source-unavailable'],
    apiTypesCompile: true
  });
  assert.deepEqual(summary.api.exportTypes, {
    initProject: 'function',
    materializeProject: 'function'
  });
  assert.equal(summary.api.materializeConfig, '.ts-quality/materialized/ts-quality.config.json');
  assert.equal(summary.api.materializeOutDir, '.ts-quality/materialized');
  assert.deepEqual(summary.api.materializedFiles, expectedMaterializedFiles);
  assert.deepEqual(summary.typesCheck, {
    compiler: 'tsc',
    passed: true,
    importStatement: "import { initProject, materializeProject } from 'ts-quality';"
  });
  assert.deepEqual(summary.capturedArtifactCorpus, {
    test: 'test/artifact-compatibility-fixtures.test.mjs',
    cliOrigin: 'fresh tarball installation: node_modules/ts-quality',
    passedTests: 8,
    failedTests: 0,
    projections: ['report --json', 'explain', 'plan', 'govern', 'authorize'],
    captures: ['historical governed-app 5.0.0', 'Kinetic Vitest/ESM', 'TSX/pnpm/Vitest', 'Jest/Yarn 4 missing-source drift denial', 'Bun/ESM one-source capture'],
    optionalFields: ['legacy absent additive', 'unknown future additive', 'minimal next-evidence'],
    rejectedSnapshots: ['unsupported schema 999', 'malformed configPath'],
    immutablePackets: true,
    bunScaleRunExercised: false
  });
  assert.deepEqual(summary.fixtureBreadth, expectedInstalledFixtureBreadth);
  assert.equal(summary.reviewFlow.fixture, 'governed-app');
  assert.equal(summary.reviewFlow.runId, 'packaging-installed-review-run');
  assert.deepEqual(summary.reviewFlow.runArtifacts, expectedInstalledReviewRunArtifacts);
  assert.deepEqual(summary.reviewFlow.report, expectedInstalledReviewSurfaceProofs.report);
  assert.deepEqual(summary.reviewFlow.explain, expectedInstalledReviewSurfaceProofs.explain);
  assert.deepEqual(summary.reviewFlow.plan, expectedInstalledReviewSurfaceProofs.plan);
  assert.deepEqual(summary.reviewFlow.trend, expectedInstalledReviewSurfaceProofs.trend);
  assert.deepEqual(summary.reviewFlow.runSelection, expectedInstalledReviewSurfaceProofs.runSelection);
  assert.deepEqual(summary.reviewFlow.materializedConfig, expectedInstalledReviewSurfaceProofs.materializedConfig);
  assert.deepEqual(summary.reviewFlow.runArtifactCompatibility, expectedInstalledReviewSurfaceProofs.runArtifactCompatibility);
  assert.deepEqual(summary.reviewFlow.legacyArtifactCompatibility, expectedInstalledReviewSurfaceProofs.legacyArtifactCompatibility);
  assert.deepEqual(summary.reviewFlow.driftDetection, expectedInstalledReviewSurfaceProofs.driftDetection);
  assert.equal(summary.reviewFlow.governIncludes, 'auth-risk-budget');
  assert.deepEqual(summary.reviewFlow.attestation, {
    subject: '.ts-quality/runs/packaging-installed-review-run/verdict.json',
    runId: 'packaging-installed-review-run',
    artifact: 'verdict.json',
    verified: true
  });
  assert.deepEqual(summary.reviewFlow.authorize, {
    agent: 'maintainer',
    outcome: 'approve',
    overrideUsed: 'maintainer',
    runId: 'packaging-installed-review-run',
    bundlePath: '.ts-quality/runs/packaging-installed-review-run/bundle.maintainer.merge.json',
    verifiedAttestations: 1
  });
  assert.deepEqual(summary.reviewFlow.releaseBotAuthorize, expectedInstalledReviewSurfaceProofs.releaseBotAuthorize);
  assert.deepEqual(summary.reviewFlow.amend, {
    proposalId: 'packaging-installed-amendment',
    outcome: 'needs-approvals',
    textArtifact: '.ts-quality/amendments/packaging-installed-amendment.result.txt'
  });
});
