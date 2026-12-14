import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { distModule, importDist, readRun } from './helpers.mjs';

const cli = distModule('packages', 'ts-quality', 'src', 'cli.js');
const evidence = await importDist('packages', 'evidence-model', 'src', 'index.js');
const file = 'src/example.js';
const header = `--- a/${file}\n+++ b/${file}\n`;
const value = 'export const value = 1;';

function check(t, source, diff) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tsq-agreement-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'src'));
  fs.writeFileSync(path.join(root, file), source);
  fs.writeFileSync(path.join(root, 'changes.diff'), diff);
  fs.writeFileSync(path.join(root, 'ts-quality.config.json'), JSON.stringify({
    sourcePatterns: ['src/**/*.js'],
    changeSet: { diffFile: 'changes.diff' },
    mutations: { coveredOnly: false, testCommand: ['node', '-e', 'process.exit(0)'] }
  }));
  const result = spawnSync(process.execPath, [cli, 'check', '--root', root, '--run-id', 'agreement'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const run = readRun(root);
  assert.deepEqual(run.changedRegions, evidence.parseUnifiedDiff(diff));
  const warnings = (run.analysisWarnings ?? []).filter(item => item.code === 'diff-source-mismatch');
  return { run, warnings };
}

test('mixed coordinates warn at the stale new-side line without moving it or changing policy', t => {
  const source = `// unstaged\n// staged\n// first\n// second\n${value}\n`;
  const worktree = `${header}@@ -0,0 +1,2 @@\n+// unstaged\n+// staged\n`;
  const head = `${header}@@ -3 +3 @@\n-export const value = 0;\n+${value}\n`;
  const stale = check(t, source, head + worktree);
  assert.equal(stale.warnings.length, 1);
  assert.equal(stale.warnings[0].changedFile, file);
  assert.match(stale.warnings[0].message, /src\/example\.js.*hunk-0.*line 3\b/);
  assert.equal(stale.run.changedRegions[0].span.startLine, 3);
  const aligned = check(t, source, head.replace(`+${value}`, '+// first') + worktree);
  assert.deepEqual(aligned.warnings, []);
  assert.deepEqual(stale.run.verdict, aligned.run.verdict);
  assert.deepEqual(check(t, source, head.replace('+3 @@', '+5 @@') + worktree).warnings, []);
});

test('only the first mismatch per @@ hunk warns, in diff order, without echoing patch text', t => {
  const diff = [header.trimEnd(), '@@ -1,2 +1,6 @@', '+// first', ' // context', '+// line 3',
    '+// PATCH_ONLY_MARKER', ' // more context', '+// stale too', '@@ -4,0 +8 @@', '+// stale again', ''].join('\n');
  const source = '// first\n// context\n// line 3\n// line 4\n// more context\n// line 6\n\n// line 8\n';
  const { run, warnings } = check(t, source, diff);
  assert.deepEqual(warnings.map(w => w.evidence), [
    ['hunkId=hunk-1', 'newSideLine=4'],
    ['hunkId=hunk-3', 'newSideLine=8']
  ]);
  assert.deepEqual(check(t, source, diff).warnings, warnings);
  assert.doesNotMatch(JSON.stringify(run), /PATCH_ONLY_MARKER/);
});

test('compares exact text with CRLF or no final newline, including blank lines and trailing spaces', t => {
  const diff = `${header}@@ -0,0 +1,3 @@\n+// λ  \r\n+\r\n+${value}\n\\ No newline at end of file\n`;
  const source = `// λ  \r\n\r\n${value}`;
  assert.deepEqual(check(t, source, diff).warnings, []);
  assert.deepEqual(check(t, source, diff.replaceAll('\r\n', '\n')).warnings, []);
  assert.match(check(t, source.trimEnd(), diff.replace('λ  ', 'λ')).warnings[0].message, /line 1\b/);
  assert.match(check(t, source, diff.replace('1;', '2;')).warnings[0].message, /line 3\b/);
});

test('a final line terminator is not an extra empty line, but a real blank line matches', t => {
  const diff = `${header}@@ -1,0 +2 @@\n+\n`;
  assert.match(check(t, `${value}\n`, diff).warnings[0].message, /line 2\b/);
  assert.deepEqual(check(t, `${value}\n\n`, diff).warnings, []);
});

test('a stale first-body ++ expression warns at its original path and line', t => {
  const diff = `${header}@@ -1 +1 @@\n--- count;\n+++ count;\n`;
  const { warnings } = check(t, '++ other;\n', diff);
  assert.deepEqual(warnings.map(w => [w.changedFile, w.evidence]), [[file, ['hunkId=hunk-0', 'newSideLine=1']]]);
  assert.deepEqual(check(t, '++ count;\n', diff).warnings, []);
});

test('synthetic ranges, pure deletions and non-analyzed paths have no source text to check', t => {
  const diff = `${header}@@ -0,0 +20,4 @@\n@@ -1 +0,0 @@\n-// old\n+++ b/notes.md\n@@ -0,0 +1 @@\n+not source\n`;
  assert.deepEqual(evidence.parseUnifiedDiffWithText(diff).addedHunks.map(blocks => blocks[0].region.filePath), ['notes.md']);
  assert.deepEqual(check(t, value, diff).warnings, []);
});
