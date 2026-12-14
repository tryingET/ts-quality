import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { distModule, importDist, readRun } from './helpers.mjs';

const api = await importDist('packages', 'ts-quality', 'src', 'index.js');
const evidence = await importDist('packages', 'evidence-model', 'src', 'index.js');
const policy = await importDist('packages', 'policy-engine', 'src', 'index.js');
const { projectedRunForDecision } = await importDist('packages', 'ts-quality', 'src', 'run-context.js');
const cli = distModule('packages', 'ts-quality', 'src', 'cli.js');
const deletion = `diff --git a/src/calc.js b/src/calc.js
--- a/src/calc.js
+++ b/src/calc.js
@@ -1,2 +1 @@
-// discarded
 export const twice = x => x * 2;
`;
const metadata = `diff --git a/src/tool.js b/src/tool.js
old mode 100644
new mode 100755
`;
const added = `diff --git a/src/id.js b/src/id.js
--- a/src/id.js
+++ b/src/id.js
@@ -0,0 +1 @@
+export const id = x => x;
`;
const notApplicable = /mutation[^\n]*not applicable[^\n]*deletion[^\n]*metadata/i;

function fixture(t, diff, { baselineFails = false, risk = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tsq-applicability-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const files = {
    'src/calc.js': 'export const twice = x => x * 2;\n',
    'src/tool.js': 'export const enabled = true;\n',
    'src/id.js': 'export const id = x => x;\n',
    'changes.diff': diff,
    '.ts-quality/constitution.ts': `export default ${JSON.stringify([{
      kind: 'risk', id: 'default-risk', paths: ['src/**'], message: 'Stay within risk budgets.',
      maxCrap: 30, minMutationScore: 0.8, minMergeConfidence: 70, ...risk
    }])};`,
    'ts-quality.config.json': JSON.stringify({
      sourcePatterns: ['src/**/*.js'],
      changeSet: { diffFile: 'changes.diff' },
      mutations: { coveredOnly: false, testCommand: ['node', '-e', baselineFails ? 'process.exit(1)' : 'process.exit(0)'] }
    })
  };
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

function invoke(root, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args, '--root', root], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

function assertNotApplicable(run) {
  assert.deepEqual(run.verdict.confidenceBreakdown.penalties, []);
  assert.equal(run.verdict.mergeConfidence, 100);
  assert.equal(run.verdict.mutationEvidence, 'not-applicable');
  assert.deepEqual(run.verdict.findings, []);
  assert.deepEqual(run.governance, []);
  assert.equal(run.controlPlane.constitution[0].minMutationScore, 0.8);
  assert.doesNotMatch(run.verdict.bestNextAction ?? '', /mutation/i);
  assert.deepEqual(run.mutationSites, []);
  assert.deepEqual(run.mutations, []);
  assert.equal(evidence.summarizeMutationScore(run.mutations).measured, false);
  assert.deepEqual(run.nextEvidenceAction.evidenceBasis.mutation, {
    status: 'not-applicable', sites: 0, killed: 0, survived: 0, errors: 0
  });
  assert.notEqual(run.nextEvidenceAction.primaryAction.kind, 'mutation-missing');
}

function assertMissing(run) {
  assert.equal(run.verdict.confidenceBreakdown.penalties.find(item => item.id === 'mutation-missing')?.amount, 25);
  assert.ok(run.governance.some(item => item.id === 'default-risk:mutation-missing'));
  assert.equal(run.verdict.outcome, 'fail');
  assert.equal(run.verdict.mutationEvidence, 'missing');
  assert.equal(run.nextEvidenceAction.evidenceBasis.mutation.status, 'missing');
  assert.equal(run.nextEvidenceAction.primaryAction.kind, 'mutation-missing');
}

test('deletion and metadata: check, persisted evidence and downstream projections agree on n/a', t => {
  const root = fixture(t, deletion + metadata);
  assert.match(api.renderMutationPreview(root), notApplicable);
  assert.equal(JSON.parse(api.renderMutationPreview(root, { json: true })).mutationEvidence, 'not-applicable');
  const stdout = invoke(root, 'check', '--run-id', 'no-added-lines');

  const run = readRun(root);
  assert.deepEqual(run.changedRegions.map(item => item.kind), ['deletion', 'metadata']);
  assertNotApplicable(run);
  const artifact = file => fs.readFileSync(path.join(root, '.ts-quality/runs/no-added-lines', file), 'utf8');
  assert.equal(JSON.parse(artifact('verdict.json')).mutationEvidence, 'not-applicable');
  assertNotApplicable(JSON.parse(artifact('report.json')));
  assert.equal(JSON.parse(artifact('next-evidence-action.json')).evidenceBasis.mutation.status, 'not-applicable');
  for (const file of ['check-summary.txt', 'pr-summary.md', 'report.md', 'explain.txt', 'next-evidence-action.prompt.md', 'plan.txt', 'govern.txt']) {
    assert.match(artifact(file), notApplicable, file);
    assert.doesNotMatch(artifact(file), /0\/0 killed|0 killed \/ 0|broaden measurable mutation scope/i, file);
  }
  assert.match(artifact('next-evidence-action.txt'), /mutationBasis: status=not-applicable/);
  assert.match(stdout, notApplicable);
  assert.match(api.renderPlan(root), notApplicable);
  assert.match(api.renderGovernance(root), notApplicable);

  // Reprojection uses the captured scope, not the current contents of the diff file.
  fs.writeFileSync(path.join(root, 'changes.diff'), deletion + added);
  assertNotApplicable(JSON.parse(invoke(root, 'report', '--json')));
  assert.match(invoke(root, 'report'), notApplicable);
  assert.match(invoke(root, 'explain'), notApplicable);
});

for (const [kind, diff] of [['deletion', deletion], ['metadata', metadata]]) {
  test(`${kind} only: mutable code outside the changed regions stays unmeasured`, t => {
    const root = fixture(t, diff);
    const { run } = api.runCheck(root);
    assert.deepEqual(run.changedRegions.map(region => region.kind), [kind]);
    assertNotApplicable(run);
  });
}

test('one added line in a different file restores missing pressure even without a site', t => {
  const root = fixture(t, deletion + metadata + added);
  const { run } = api.runCheck(root);
  assert.deepEqual(run.changedRegions.map(region => region.kind), ['deletion', 'metadata', 'added']);
  assertMissing(run);
  assertMissing(JSON.parse(api.renderLatestReport(root, 'json')));
  assert.equal(JSON.parse(api.renderMutationPreview(root, { json: true })).mutationEvidence, undefined);

  assert.doesNotMatch(api.renderLatestExplain(root), notApplicable);
});

test('an extra whole-file change without a diff region is not proven deletion-only', t => {
  const root = fixture(t, deletion);
  assertMissing(api.runCheck(root, { changedFiles: ['src/id.js'] }).run);
});

test('n/a does not excuse a failing baseline or suppress unrelated risk findings', t => {
  const root = fixture(t, metadata, { baselineFails: true, risk: { minMergeConfidence: 90 } });
  const { run } = api.runCheck(root);
  assert.equal(run.verdict.outcome, 'fail');
  assert.deepEqual(run.verdict.confidenceBreakdown.penalties.map(item => item.id), ['mutation-baseline', 'governance']);
  assert.deepEqual(run.governance.map(item => item.id), ['default-risk:confidence']);
  assert.equal(run.verdict.mutationEvidence, 'not-applicable');
  assert.equal(run.nextEvidenceAction.primaryAction.kind, 'mutation-baseline');
});

test('one non-mutatable addition in the deletion hunk restores missing pressure', t => {
  const diff = deletion.replace('+1 @@', '+1,2 @@') + '+// one added comment\n';
  const root = fixture(t, diff);
  fs.appendFileSync(path.join(root, 'src/calc.js'), '// one added comment\n');
  const { run } = api.runCheck(root);
  assert.deepEqual(run.changedRegions.map(region => region.kind), ['deletion', 'added']);
  assertMissing(run);
});

test('even an addition outside the source patterns prevents n/a', t => {
  const root = fixture(t, metadata + added.replaceAll('src/id.js', 'README.md').replace('export const id = x => x;', '# Title'));
  fs.writeFileSync(path.join(root, 'README.md'), '# Title\n');
  assertMissing(api.runCheck(root).run);
});

test('one added mutable line is measured and budgeted normally', t => {
  const root = fixture(t, deletion + added.replace('x => x;', 'x => x * 2;'));
  fs.writeFileSync(path.join(root, 'src/id.js'), 'export const id = x => x * 2;\n');
  const { run } = api.runCheck(root);
  assert.equal(run.verdict.mutationEvidence, 'measured');
  assert.ok(run.mutations.length > 0);
  assert.ok(run.mutations.every(item => item.filePath === 'src/id.js' && item.status === 'survived'));
  assert.ok(run.verdict.confidenceBreakdown.penalties.some(item => item.id === 'mutation-score'));
  assert.ok(run.governance.some(item => item.id === 'default-risk:mutation'));
  assert.equal(run.nextEvidenceAction.evidenceBasis.mutation.status, 'survivors');
  assert.doesNotMatch(api.renderLatestExplain(root), notApplicable);
});

test('empty or untyped regions are not proof that there were no additions', () => {
  const untyped = { filePath: 'src/calc.js', hunkId: 'legacy', span: { startLine: 2, endLine: 1 } };
  for (const changedRegions of [undefined, [], [untyped], [...evidence.parseUnifiedDiff(deletion), untyped]]) {
    const { verdict } = policy.evaluatePolicy({
      nowIso: '2026-12-14T00:00:00Z', policy: policy.defaultPolicy(), changedFiles: ['src/calc.js'], changedRegions,
      changedComplexity: [], mutations: [], behaviorClaims: [], governance: [], waivers: []
    });
    assert.equal(verdict.mutationEvidence, 'missing');
    assert.equal(verdict.confidenceBreakdown.penalties[0].id, 'mutation-missing');
  }
});

test('a legacy verdict without applicability is not upgraded on projection', t => {
  const root = fixture(t, deletion);
  const { run } = api.runCheck(root);
  delete run.verdict.mutationEvidence;
  delete run.nextEvidenceAction;
  const { projectedRun } = projectedRunForDecision(root, run);
  assert.equal(projectedRun.verdict.mutationEvidence, 'missing');
  assert.ok(projectedRun.verdict.findings.some(item => item.id === 'policy:mutation-missing'));
  assert.ok(projectedRun.governance.some(item => item.id === 'default-risk:mutation-missing'));
});

test('navigation and comparable trend label n/a rather than imply measured success', t => {
  const root = fixture(t, deletion);
  api.runCheck(root, { runId: 'first' });
  api.runCheck(root, { runId: 'second' });
  const navigation = JSON.parse(api.renderNavigation(root, { json: true }));
  assert.deepEqual(navigation.queue, []);
  assert.equal(navigation.mutationEvidence, 'not-applicable');
  assert.match(api.renderNavigation(root, {}), notApplicable);
  assert.match(api.renderTrend(root), notApplicable);
  assert.doesNotMatch(api.renderTrend(root), /Surviving mutant delta: 0/);
});
