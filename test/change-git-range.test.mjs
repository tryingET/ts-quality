import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { distModule, readRun } from './helpers.mjs';

// AK11680: changeSet.gitRange makes ts-quality generate the changed-scope diff itself
// (docs/decisions/2026-12-25-ts-quality-owns-diff-generation.md).
const cli = distModule('packages', 'ts-quality', 'src', 'cli.js');
const isolatedGit = { GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: '1' };

function git(root, ...args) {
  const result = spawnSync('git', ['-c', 'user.name=ts-quality-test', '-c', 'user.email=test@example.invalid', '-C', root, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...isolatedGit }
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

function write(root, relativePath, text) {
  fs.mkdirSync(path.dirname(path.join(root, relativePath)), { recursive: true });
  fs.writeFileSync(path.join(root, relativePath), text);
}

// base: two source lines. head: one line changed, a test and a README changed too.
function repo(t, changeSet, { extras = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tsq-git-range-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  git(root, 'init', '-q', '-b', 'main');
  write(root, 'src/example.js', 'export const a = 1;\nexport const b = 2;\n');
  write(root, 'test/example.test.js', '// test\n');
  write(root, 'README.md', 'readme\n');
  if (extras) {
    write(root, 'src/old.js', Array.from({ length: 12 }, (_, index) => `export const v${index} = ${index};\n`).join(''));
    write(root, 'src/\u00fcmlaut.js', 'export const u = 1;\n');
  }
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'base');
  const base = git(root, 'rev-parse', 'HEAD');
  write(root, 'src/example.js', 'export const a = 1;\nexport const b = 3;\n');
  write(root, 'test/example.test.js', '// test changed\n');
  write(root, 'README.md', 'readme changed\n');
  if (extras) {
    git(root, 'mv', 'src/old.js', 'src/renamed.js');
    write(root, 'src/renamed.js', fs.readFileSync(path.join(root, 'src/renamed.js'), 'utf8').replace('v11 = 11', 'v11 = 12'));
    write(root, 'src/\u00fcmlaut.js', 'export const u = 2;\n');
  }
  git(root, 'commit', '-q', '-am', 'head');
  const head = git(root, 'rev-parse', 'HEAD');
  write(root, 'ts-quality.config.json', JSON.stringify({
    sourcePatterns: ['src/**/*.js'],
    testPatterns: ['test/**/*.js'],
    changeSet: changeSet({ base, head }),
    mutations: { coveredOnly: false, testCommand: ['node', '-e', 'process.exit(0)'] }
  }));
  return { root, base, head };
}

function check(root, runId, env = isolatedGit) {
  return spawnSync(process.execPath, [cli, 'check', '--root', root, '--run-id', runId], { encoding: 'utf8', env: { ...process.env, ...env } });
}

test('Given gitRange without head, When check runs, Then only added source lines from base to the worktree are changed and the provenance is recorded', (t) => {
  const { root, base, head } = repo(t, ({ base }) => ({ gitRange: { base } }));
  write(root, 'src/example.js', 'export const a = 1;\nexport const b = 3;\nexport const c = 4;\n');
  const result = check(root, 'worktree');
  assert.equal(result.status, 0, result.stderr);
  const run = readRun(root);
  assert.deepEqual(run.changedFiles, ['src/example.js']);
  assert.deepEqual(run.changedRegions.map((region) => [region.filePath, region.span.startLine, region.span.endLine]), [['src/example.js', 2, 3]]);
  assert.deepEqual((run.analysisWarnings ?? []).filter((warning) => warning.code === 'diff-source-mismatch'), []);
  const source = run.analysis.changeSource;
  assert.equal(source.kind, 'git-range');
  assert.equal(source.target, 'worktree');
  assert.equal(source.baseCommit, base);
  assert.equal(source.headCommit, head);
  assert.equal(source.head, undefined);
  assert.match(source.patchDigest, /^sha256:[0-9a-f]{64}$/);
  assert.match(source.gitVersion, /^git version /);
  assert.ok(source.gitArgs.includes('-U0'));
});

test('Given gitRange with head equal to the clean checked-out HEAD, When check runs, Then the diff is base..head', (t) => {
  const { root, head } = repo(t, ({ base, head }) => ({ gitRange: { base, head } }));
  const result = check(root, 'head');
  assert.equal(result.status, 0, result.stderr);
  const run = readRun(root);
  assert.deepEqual(run.changedRegions.map((region) => [region.filePath, region.span.startLine, region.span.endLine]), [['src/example.js', 2, 2]]);
  assert.equal(run.analysis.changeSource.target, 'head');
  assert.equal(run.analysis.changeSource.head, head);
});

test('Given gitRange.head that is not the checked-out HEAD, When check runs, Then it refuses and names both commits', (t) => {
  const { root, base, head } = repo(t, ({ base }) => ({ gitRange: { base, head: base } }));
  const result = check(root, 'wrong-head');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, new RegExp(`${base}.*is not the checked-out HEAD \\(${head}\\)`));
});

test('Given gitRange.head and an uncommitted analyzed source change, When check runs, Then it refuses and names the file', (t) => {
  const { root } = repo(t, ({ base, head }) => ({ gitRange: { base, head } }));
  write(root, 'src/example.js', 'export const a = 9;\nexport const b = 3;\n');
  const dirty = check(root, 'dirty');
  assert.notEqual(dirty.status, 0);
  assert.match(dirty.stderr, /analyzed source differs from .*src\/example\.js/);
});

test('Given an uncommitted change outside analyzed source, When gitRange.head is set, Then check still runs', (t) => {
  const { root } = repo(t, ({ base, head }) => ({ gitRange: { base, head } }));
  write(root, 'README.md', 'readme dirty\n');
  const result = check(root, 'dirty-readme');
  assert.equal(result.status, 0, result.stderr);
});

test('Given both gitRange and diffFile, or a malformed gitRange, When check runs, Then the config is refused', (t) => {
  const both = repo(t, ({ base }) => ({ gitRange: { base }, diffFile: 'changes.diff' }));
  assert.match(check(both.root, 'both').stderr, /changeSet\.gitRange and changeSet\.diffFile are exclusive/);
  const option = repo(t, () => ({ gitRange: { base: '--output=x' } }));
  assert.match(check(option.root, 'option').stderr, /must name a commit, not an option/);
  const unknown = repo(t, () => ({ gitRange: { base: 'no-such-ref' } }));
  assert.match(check(unknown.root, 'unknown').stderr, /changeSet\.gitRange\.base does not name a commit/);
  const extra = repo(t, ({ base }) => ({ gitRange: { base, tip: 'x' } }));
  assert.match(check(extra.root, 'extra').stderr, /unknown keys: tip/);
});

test('Given hostile user git configuration, When check runs, Then the generated patch is unchanged', (t) => {
  const { root, base, head } = repo(t, ({ base, head }) => ({ gitRange: { base, head } }), { extras: true });
  assert.equal(check(root, 'plain').status, 0);
  const plainRun = readRun(root);
  const plain = plainRun.analysis.changeSource.patchDigest;
  assert.deepEqual(plainRun.changedRegions.map((region) => [region.filePath, region.span.startLine]), [
    ['src/example.js', 2], ['src/renamed.js', 12], ['src/\u00fcmlaut.js', 1]
  ].sort((left, right) => left[0].localeCompare(right[0])));
  const hostile = path.join(root, '..', `${path.basename(root)}.gitconfig`);
  t.after(() => fs.rmSync(hostile, { force: true }));
  fs.writeFileSync(hostile, '[diff]\n\tnoprefix = true\n\tmnemonicPrefix = true\n\trenames = false\n\trelative = true\n\tcontext = 7\n\tinterHunkContext = 9\n\talgorithm = patience\n[color]\n\tui = always\n[core]\n\tquotePath = true\n');
  const hostileEnv = { GIT_CONFIG_GLOBAL: hostile, GIT_CONFIG_NOSYSTEM: '1', GIT_DIFF_OPTS: '--unified=5' };
  // The hostile settings do change an unpinned git diff, so the equality below is a real check.
  const unpinned = (env) => spawnSync('git', ['-C', root, 'diff', base, head], { encoding: 'utf8', env: { ...process.env, ...env } }).stdout;
  assert.notEqual(unpinned(hostileEnv), unpinned(isolatedGit));
  const result = check(root, 'hostile', hostileEnv);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readRun(root).analysis.changeSource.patchDigest, plain);
});
