import fs from 'fs';
import os from 'os';
import path from 'path';
import test from 'node:test';
import assert from 'assert/strict';
import { importDist } from './helpers.mjs';

const crap = await importDist('packages', 'crap4ts', 'src', 'index.js');
const mutate = await importDist('packages', 'ts-mutate', 'src', 'index.js');
const invariants = await importDist('packages', 'invariants', 'src', 'index.js');
const evidence = await importDist('packages', 'evidence-model', 'src', 'index.js');
const trend = await importDist('packages', 'ts-quality', 'src', 'trend.js');

const TWO_FUNCTIONS = [
  'export function first(a: number): number {', // 1
  '  const x = a + 1;',                          // 2
  '  if (x > 2 &&',                              // 3
  '      x < 10) {',                             // 4
  '    return x;',                               // 5
  '  }',                                         // 6
  '  return 0;',                                 // 7
  '}',                                           // 8
  '',                                            // 9
  'export function second(b: number): number {', // 10
  '  return b === 0 ? 1 : b;',                   // 11
  '}'                                            // 12
].join('\n');

test('S2 crap4ts: deletion inside a function marks only that function changed; top-level deletion marks neither neighbor', () => {
  const insideDeletion = [{
    filePath: 'src/sample.ts',
    hunkId: 'hunk-0',
    kind: 'deletion',
    span: { startLine: 5, endLine: 4 }
  }];
  const insideResult = crap.analyzeSource('src/sample.ts', TWO_FUNCTIONS, [], new Set(['src/sample.ts']), insideDeletion);
  assert.deepEqual(
    insideResult.map((item) => [item.symbol, item.changed]),
    [['function:first', true], ['function:second', false]]
  );

  // Top-level deletion between line 9 and line 10 (outside both functions) marks neither neighbor.
  const topLevelDeletion = [{
    filePath: 'src/sample.ts',
    hunkId: 'hunk-0',
    kind: 'deletion',
    span: { startLine: 10, endLine: 9 }
  }];
  const topLevelResult = crap.analyzeSource('src/sample.ts', TWO_FUNCTIONS, [], new Set(['src/sample.ts']), topLevelDeletion);
  assert.deepEqual(
    topLevelResult.map((item) => [item.symbol, item.changed]),
    [['function:first', false], ['function:second', false]]
  );

  // Metadata-only region (rename/mode change) marks zero functions changed and does not widen to whole file.
  const metadataOnly = [{
    filePath: 'src/sample.ts',
    hunkId: 'hunk-0',
    kind: 'metadata',
    span: { startLine: 1, endLine: 0 }
  }];
  const metadataResult = crap.analyzeSource('src/sample.ts', TWO_FUNCTIONS, [], new Set(['src/sample.ts']), metadataOnly);
  assert.deepEqual(
    metadataResult.map((item) => [item.symbol, item.changed]),
    [['function:first', false], ['function:second', false]]
  );
});

test('S2 catalog: deletion anchor never makes even a multi-line enclosing expression eligible and never falls back to whole-file', () => {
  const deletionInsideMultilineCondition = [{
    filePath: 'src/sample.ts',
    hunkId: 'hunk-0',
    kind: 'deletion',
    span: { startLine: 4, endLine: 3 }
  }];
  const sites = mutate.discoverMutationSites(TWO_FUNCTIONS, 'src/sample.ts', [], ['src/sample.ts'], deletionInsideMultilineCondition, false);
  assert.deepEqual(sites, []);
});

test('S2 invariants: deletion-only and metadata-only regions emit distinct messages instead of missing-mutation warnings', () => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-quality-s2-inv-'));
  fs.mkdirSync(path.join(rootDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'test'), { recursive: true });
  fs.writeFileSync(path.join(rootDir, 'src/sample.ts'), TWO_FUNCTIONS, 'utf8');
  fs.writeFileSync(path.join(rootDir, 'test/sample.test.mjs'), 'import "../src/sample.ts"; // sample check\n', 'utf8');

  const claims = invariants.evaluateInvariants({
    rootDir,
    invariants: [{
      id: 'sample.inv',
      title: 'Sample invariant',
      description: 'Sample description',
      severity: 'medium',
      selectors: ['src/sample.ts'],
      scenarios: [{ id: 's1', description: 'sample', keywords: ['sample'], expected: 'ok' }]
    }],
    changedFiles: ['src/sample.ts'],
    changedRegions: [
      { filePath: 'src/sample.ts', hunkId: 'hunk-0', kind: 'deletion', span: { startLine: 10, endLine: 9 } },
      { filePath: 'src/sample.ts', hunkId: 'hunk-1', kind: 'metadata', span: { startLine: 1, endLine: 0 } }
    ],
    complexity: [],
    mutationSites: [],
    mutations: [],
    testPatterns: ['test/**/*.mjs']
  });

  assert.equal(claims.length, 1);
  assert.equal(claims[0].evidence.some((line) => line.includes('hunk-0') && line.includes('deletion-only')), true, JSON.stringify(claims[0].evidence));
  assert.equal(claims[0].evidence.some((line) => line.includes('hunk-1') && line.includes('metadata-only')), true, JSON.stringify(claims[0].evidence));
  assert.equal(claims[0].evidence.some((line) => line.includes('has no selected mutation sites')), false, JSON.stringify(claims[0].evidence));
});

test('S2 trend: changedRegionSignatures includes region kind so deletion and metadata regions on the same span are not comparable', () => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-quality-s2-trend-'));
  const makeRun = (runId, createdAt, kind) => ({
    version: '1',
    runId,
    createdAt,
    repo: { rootDir, name: 'repo', packages: [], digest: 'd' },
    files: [],
    changedFiles: ['src/sample.ts'],
    changedRegions: [{ filePath: 'src/sample.ts', hunkId: 'hunk-0', kind, span: { startLine: 1, endLine: 0 } }],
    coverage: [],
    complexity: [],
    mutations: [],
    invariants: [],
    behaviorClaims: [],
    governance: [],
    attestations: [],
    verdict: { outcome: 'pass', mergeConfidence: 100, reasons: [], findings: [], blockedBy: [] }
  });
  evidence.writeRunArtifact(rootDir, makeRun('run-1', '2026-12-13T00:00:00.000Z', 'deletion'));
  const match = trend.latestComparableRunOrUndefined(rootDir, {
    runId: 'run-2',
    changedFiles: ['src/sample.ts'],
    changedRegions: [{ filePath: 'src/sample.ts', hunkId: 'hunk-0', kind: 'metadata', span: { startLine: 1, endLine: 0 } }],
    invariants: []
  });
  assert.equal(match, undefined);
});
