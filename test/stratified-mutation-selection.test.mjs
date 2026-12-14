import fs from 'fs';
import os from 'os';
import path from 'path';
import test from 'node:test';
import assert from 'assert/strict';
import { spawnSync } from 'child_process';
import { distModule, importDist } from './helpers.mjs';

const mutate = await importDist('packages', 'ts-mutate', 'src', 'index.js');
const cli = distModule('packages', 'ts-quality', 'src', 'cli.js');

const TWO_HUNK_SOURCE = [
  'export function topFn(a, b) {',   // 1
  '  if (a === b && a > 0) {',       // 2  (multiple sites)
  '    return a + 1;',               // 3
  '  }',                             // 4
  '  return 0;',                     // 5
  '}',                               // 6
  '',                                // 7
  'export function midFn(x) {',      // 8
  '  return x > 1;',                 // 9
  '}',                               // 10
  '',                                // 11
  'export function bottomFn(c) {',   // 12
  '  return c === 1 ? 1 : 0;',       // 13 (multiple sites)
  '}',                               // 14
  ''
].join('\n');

function makeRepo(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tsq-s3-stratified-'));
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
  }
  return root;
}

test('S3: two hunks (top and bottom) with maxSites=2 selects one site per hunk and preserves byte-identical site IDs', () => {
  const root = makeRepo({ 'src/sample.js': TWO_HUNK_SOURCE });
  const regions = [
    { filePath: 'src/sample.js', hunkId: 'hunk-0', kind: 'added', span: { startLine: 2, endLine: 3 } },
    { filePath: 'src/sample.js', hunkId: 'hunk-1', kind: 'added', span: { startLine: 13, endLine: 13 } }
  ];
  const discovered = mutate.discoverMutationSites(TWO_HUNK_SOURCE, 'src/sample.js', [], ['src/sample.js'], regions, false);
  const discoveredIds = new Set(discovered.map((site) => site.id));

  const selection = mutate.selectMutationSites({
    repoRoot: root,
    sourceFiles: ['src/sample.js'],
    changedFiles: ['src/sample.js'],
    changedRegions: regions,
    maxSites: 2
  });

  assert.equal(selection.sites.length, 2);
  assert.deepEqual(selection.sites.map((site) => site.span.startLine), [2, 13]);
  assert.equal(selection.sites.every((site) => discoveredIds.has(site.id)), true);
  assert.deepEqual(selection.ledger.strata, { total: 2, sampled: 2 });
  assert.equal(selection.ledger.selected?.length, 2);
  assert.equal(selection.ledger.selected?.[0]?.stratum, 'src/sample.js#region:2-3');
  assert.equal(selection.ledger.selected?.[1]?.stratum, 'src/sample.js#region:13-13');
  assert.equal(selection.ledger.excluded.filter((item) => item.reason === 'budget-sites').length, discovered.length - 2);
});

test('S3: without changedRegions, round-robin stratifies across top-level functions in file-asc, startLine-asc order', () => {
  const root = makeRepo({
    'src/b.js': 'export function fb(x) {\n  return x === 1 && x > 0;\n}\n',
    'src/a.js': TWO_HUNK_SOURCE
  });

  const selection = mutate.selectMutationSites({
    repoRoot: root,
    sourceFiles: ['src/b.js', 'src/a.js'],
    changedFiles: ['src/b.js', 'src/a.js'],
    maxSites: 4
  });

  // Strata sorted by (filePath asc, top-level function startLine asc):
  // 1: src/a.js topFn (lines 1-6), 2: src/a.js midFn (lines 8-10), 3: src/a.js bottomFn (lines 12-14), 4: src/b.js fb (lines 1-3)
  assert.deepEqual(
    selection.sites.map((site) => `${site.filePath}:${site.span.startLine}`),
    ['src/a.js:2', 'src/a.js:9', 'src/a.js:13', 'src/b.js:2']
  );
  assert.deepEqual(selection.ledger.strata, { total: 4, sampled: 4 });
});

test('S3: same-line sibling functions count separately and receive one turn each before a second site', (t) => {
  const filePath = 'src/siblings.ts';
  const source = 'const a=x=>x === 1 && x > 0; const b=y=>y === 2 && y > 0;';
  const repoRoot = makeRepo({ [filePath]: source });
  t.after(() => fs.rmSync(repoRoot, { recursive: true, force: true }));
  const select = (maxSites) => mutate.selectMutationSites({ repoRoot, sourceFiles: [filePath], changedFiles: [filePath], maxSites });
  const single = select(1);
  assert.deepEqual(single.ledger.strata, { total: 2, sampled: 1 });
  const pair = select(2);
  assert.deepEqual(pair.ledger.strata, { total: 2, sampled: 2 });
  assert.deepEqual(pair.sites.map((site) => site.startOffset < source.indexOf('const b')), [true, false]);
  assert.equal(new Set(pair.ledger.selected.map((entry) => entry.stratum)).size, 2);
  const eligible = mutate.discoverMutationSites(source, filePath, [], [filePath], [], false);
  assert.deepEqual(select().sites.map((site) => site.id), eligible.map((site) => site.id));
  assert.equal(pair.sites.every((site) => eligible.some((candidate) => candidate.id === site.id)), true);
});

test('S3: capped selection orders paths by code unit regardless of process locale', (t) => {
  const source = 'export const f = x => x > 0;';
  const repoRoot = makeRepo({ 'ä.ts': source, 'z.ts': source });
  t.after(() => fs.rmSync(repoRoot, { recursive: true, force: true }));
  const modulePath = distModule('packages', 'ts-mutate', 'src', 'index.js');
  const script = `
    const { selectMutationSites } = require(process.argv[1]);
    const sourceFiles = ['ä.ts', 'z.ts'];
    const selection = selectMutationSites({ repoRoot: process.argv[2], sourceFiles, changedFiles: sourceFiles, maxSites: 1 });
    console.log(selection.sites[0].filePath);
  `;
  const paths = ['en_US.UTF-8', 'sv_SE.UTF-8'].map((locale) => {
    const run = spawnSync(process.execPath, ['-e', script, modulePath, repoRoot], { encoding: 'utf8', env: { ...process.env, LC_ALL: locale } });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
  });
  assert.deepEqual(paths, ['z.ts', 'z.ts']);
});

test('S3: when budget covers fewer strata than exist, preview and check report unsampled strata explicitly', () => {
  const root = makeRepo({
    'src/sample.js': TWO_HUNK_SOURCE,
    'test/sample.test.mjs': [
      "import test from 'node:test';",
      "import assert from 'assert/strict';",
      "import { topFn, midFn, bottomFn } from '../src/sample.js';",
      "test('covers all three', () => {",
      '  assert.equal(topFn(2, 2), 3);',
      '  assert.equal(topFn(1, 2), 0);',
      '  assert.equal(topFn(0, 0), 0);',
      '  assert.equal(midFn(2), true);',
      '  assert.equal(midFn(1), false);',
      '  assert.equal(bottomFn(1), 1);',
      '  assert.equal(bottomFn(2), 0);',
      '});',
      ''
    ].join('\n'),
    'changes.diff': [
      'diff --git a/src/sample.js b/src/sample.js',
      '--- a/src/sample.js',
      '+++ b/src/sample.js',
      '@@ -1,3 +1,3 @@',
      ' export function topFn(a, b) {',
      '-  if (a === b) {',
      '+  if (a === b && a > 0) {',
      '     return a + 1;',
      '@@ -8,3 +8,3 @@',
      ' export function midFn(x) {',
      '-  return x >= 1;',
      '+  return x > 1;',
      ' }',
      '@@ -12,3 +12,3 @@',
      ' export function bottomFn(c) {',
      '-  return c === 0 ? 1 : 0;',
      '+  return c === 1 ? 1 : 0;',
      ' }',
      ''
    ].join('\n'),
    'coverage/lcov.info': [
      'SF:src/sample.js',
      'DA:2,1',
      'DA:3,1',
      'DA:5,1',
      'DA:9,1',
      'DA:13,1',
      'end_of_record',
      ''
    ].join('\n'),
    'ts-quality.config.json': JSON.stringify({
      sourcePatterns: ['src/**/*.js'],
      testPatterns: ['test/**/*.mjs'],
      coverage: { lcovPath: 'coverage/lcov.info', generateWhenMissing: false },
      mutations: { testCommand: ['node', '--test', 'test/sample.test.mjs'], coveredOnly: true, timeoutMs: 10000, maxSites: 2 },
      policy: { maxChangedCrap: 30, minMutationScore: 0.5, minMergeConfidence: 50 },
      changeSet: { diffFile: 'changes.diff' }
    }, null, 2)
  });

  const preview = spawnSync('node', [cli, 'mutations', 'preview', '--root', root], { encoding: 'utf8' });
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /Strata: sampled 2 \/ 3/);
  assert.match(preview.stdout, /unsampled/i);

  const check = spawnSync('node', [cli, 'check', '--root', root, '--run-id', 'unsampled-run'], { encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
  assert.match(check.stdout, /Mutation sampling covered 2 of 3/);

  const run = JSON.parse(fs.readFileSync(path.join(root, '.ts-quality', 'runs', 'unsampled-run', 'run.json'), 'utf8'));
  assert.deepEqual(run.mutationSelection?.strata, { total: 3, sampled: 2 });
  assert.equal(run.analysisWarnings?.some((item) => item.code === 'unsampled-mutation-strata'), true);

  const explain = spawnSync('node', [cli, 'explain', '--root', root, '--run-id', 'unsampled-run'], { encoding: 'utf8' });
  assert.equal(explain.status, 0, explain.stderr);
  assert.match(explain.stdout, /Mutation sampling covered 2 of 3/);
});
