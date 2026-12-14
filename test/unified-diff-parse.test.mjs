import test from 'node:test';
import assert from 'assert/strict';
import { importDist } from './helpers.mjs';

const evidence = await importDist('packages', 'evidence-model', 'src', 'index.js');

test('S1(a): -U3 pure-deletion hunk emits one empty-interval deletion anchor and zero added regions', () => {
  const diff = [
    'diff --git a/src/domain/treeBuilder.ts b/src/domain/treeBuilder.ts',
    'index 1111111..2222222 100644',
    '--- a/src/domain/treeBuilder.ts',
    '+++ b/src/domain/treeBuilder.ts',
    '@@ -134,13 +134,6 @@ const keep = () => {',
    ' const before1 = 1;',
    ' const before2 = 2;',
    ' const before3 = 3;',
    '-const getOuterGroupId = (element) => {',
    '-  if (!element.groupIds || element.groupIds.length === 0) {',
    '-    return null;',
    '-  }',
    '-  return element.groupIds[element.groupIds.length - 1];',
    '-};',
    '-',
    ' const after1 = 4;',
    ' const after2 = 5;',
    ' const after3 = 6;'
  ].join('\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [{
    filePath: 'src/domain/treeBuilder.ts',
    hunkId: 'hunk-0',
    kind: 'deletion',
    span: { startLine: 137, endLine: 136 },
    hunkSpan: { startLine: 134, endLine: 139 }
  }]);
});

test('S1(a2): -U0 pure-deletion hunk (+N,0) emits the exact same empty-interval deletion anchor without a 1-line context leak', () => {
  const diff = [
    'diff --git a/src/domain/treeBuilder.ts b/src/domain/treeBuilder.ts',
    '--- a/src/domain/treeBuilder.ts',
    '+++ b/src/domain/treeBuilder.ts',
    '@@ -137,7 +136,0 @@ const before3 = 3;',
    '-const getOuterGroupId = (element) => {',
    '-  if (!element.groupIds || element.groupIds.length === 0) {',
    '-    return null;',
    '-  }',
    '-  return element.groupIds[element.groupIds.length - 1];',
    '-};',
    '-'
  ].join('\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [{
    filePath: 'src/domain/treeBuilder.ts',
    hunkId: 'hunk-0',
    kind: 'deletion',
    span: { startLine: 137, endLine: 136 },
    hunkSpan: { startLine: 137, endLine: 136 }
  }]);
});

test('S1(b): mixed hunk emits only coalesced added runs (plus standalone deletions) and excludes context lines', () => {
  const diff = [
    'diff --git a/src/calc.ts b/src/calc.ts',
    '--- a/src/calc.ts',
    '+++ b/src/calc.ts',
    '@@ -10,9 +10,10 @@ export function calc(x: number) {',
    ' const a = 1;',
    '-const oldLine = 2;',
    '+const newLine1 = 2;',
    '+const newLine2 = 3;',
    ' const mid1 = 4;',
    ' const mid2 = 5;',
    '-const removedOnly = 6;',
    ' const mid3 = 7;',
    '+const appended = 8;',
    ' return a;'
  ].join('\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [
    {
      filePath: 'src/calc.ts',
      hunkId: 'hunk-0',
      kind: 'added',
      span: { startLine: 11, endLine: 12 },
      hunkSpan: { startLine: 10, endLine: 19 }
    },
    {
      filePath: 'src/calc.ts',
      hunkId: 'hunk-1',
      kind: 'deletion',
      span: { startLine: 15, endLine: 14 },
      hunkSpan: { startLine: 10, endLine: 19 }
    },
    {
      filePath: 'src/calc.ts',
      hunkId: 'hunk-2',
      kind: 'added',
      span: { startLine: 16, endLine: 16 },
      hunkSpan: { startLine: 10, endLine: 19 }
    }
  ]);
});

test('S1(c): deleted file (+++ /dev/null) resets currentFile so its hunks are never attributed to the previous file', () => {
  const diff = [
    'diff --git a/src/keep.ts b/src/keep.ts',
    '--- a/src/keep.ts',
    '+++ b/src/keep.ts',
    '@@ -1,2 +1,3 @@',
    ' export const a = 1;',
    '+export const b = 2;',
    ' export const c = 3;',
    'diff --git a/src/deleted.ts b/src/deleted.ts',
    'deleted file mode 100644',
    '--- a/src/deleted.ts',
    '+++ /dev/null',
    '@@ -1,2 +0,0 @@',
    '-export const dead1 = 1;',
    '-export const dead2 = 2;'
  ].join('\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [{
    filePath: 'src/keep.ts',
    hunkId: 'hunk-0',
    kind: 'added',
    span: { startLine: 2, endLine: 2 },
    hunkSpan: { startLine: 1, endLine: 3 }
  }]);
});

test('S1(d): added body line starting with +++ b/ inside a hunk is parsed as content, not a file header', () => {
  const diff = [
    'diff --git a/src/fixture.ts b/src/fixture.ts',
    '--- a/src/fixture.ts',
    '+++ b/src/fixture.ts',
    '@@ -1,2 +1,4 @@',
    ' const lines = [',
    '+++ b/evil.ts',
    '+@@ -1,1 +1,1 @@',
    ' ];'
  ].join('\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [{
    filePath: 'src/fixture.ts',
    hunkId: 'hunk-0',
    kind: 'added',
    span: { startLine: 2, endLine: 3 },
    hunkSpan: { startLine: 1, endLine: 4 }
  }]);
});

test('first-body --- and +++ expressions keep U3 changes and later hunks on the original file', () => {
  const diff = [
    '--- a/a.ts', '+++ b/a.ts', '@@ -1,4 +1,4 @@',
    '--- count;', '+++ count;', ' // keep', ' // keep', ' // keep',
    '@@ -9,4 +9,4 @@', ' // keep', ' // keep', ' // keep', '-count += 1;', '+count += 2;'
  ].join('\n');
  const { regions, addedHunks } = evidence.parseUnifiedDiffWithText(diff);
  assert.deepEqual(regions.map(({ filePath, span }) => [filePath, span.startLine, span.endLine]), [
    ['a.ts', 1, 1], ['a.ts', 12, 12]
  ]);
  assert.deepEqual(addedHunks.map(blocks => blocks[0].lines), [['++ count;'], ['count += 2;']]);
});

test('first-body header lookalikes count as U0 replacement, insertion and deletion content', () => {
  const diff = [
    '--- a/a.ts', '+++ b/a.ts', '@@ -1 +1 @@', '--- count;', '+++ count;',
    '@@ -3,0 +4 @@', '+++ total;', '@@ -6 +6,0 @@', '--- total;',
    '@@ -9,0 +10 @@', '+++ b/lookalike.ts', '\\ No newline at end of file'
  ].join('\n');
  const { regions, addedHunks } = evidence.parseUnifiedDiffWithText(diff);
  assert.deepEqual(regions.map(({ filePath, kind, span }) => [filePath, kind, span.startLine, span.endLine]), [
    ['a.ts', 'added', 1, 1], ['a.ts', 'added', 4, 4], ['a.ts', 'deletion', 7, 6], ['a.ts', 'added', 10, 10]
  ]);
  assert.deepEqual(addedHunks.map(blocks => blocks[0].lines), [['++ count;'], ['++ total;'], ['++ b/lookalike.ts']]);
});

test('synthetic header-only ranges end at the next single or paired file header', () => {
  const diff = [
    '+++ b/a.ts', '@@ -0,0 +1,42 @@', '+++ b/b.ts', '@@ -1,3 +1,3 @@',
    '--- a/c.ts', '+++ b/c.ts', '@@ -1 +1 @@', '-old', '+new'
  ].join('\n');
  const { regions, addedHunks } = evidence.parseUnifiedDiffWithText(diff);
  assert.deepEqual(regions.map(({ filePath, span }) => [filePath, span.endLine]), [
    ['a.ts', 42], ['b.ts', 3], ['c.ts', 1]
  ]);
  assert.deepEqual(addedHunks.map(blocks => blocks[0].lines), [['new']]);
});

test('S1(e): trailing TAB appended by git on paths containing spaces is trimmed', () => {
  const diff = [
    'diff --git a/src/my file.ts b/src/my file.ts',
    '--- a/src/my file.ts\t',
    '+++ b/src/my file.ts\t',
    '@@ -1,1 +1,2 @@',
    ' const x = 1;',
    '+const y = 2;'
  ].join('\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [{
    filePath: 'src/my file.ts',
    hunkId: 'hunk-0',
    kind: 'added',
    span: { startLine: 2, endLine: 2 },
    hunkSpan: { startLine: 1, endLine: 2 }
  }]);
});

test('S1(f): C-escaped quoted non-ASCII path is decoded into UTF-8', () => {
  const diff = [
    'diff --git "a/src/\\303\\244.ts" "b/src/\\303\\244.ts"',
    '--- "a/src/\\303\\244.ts"',
    '+++ "b/src/\\303\\244.ts"',
    '@@ -1,1 +1,2 @@',
    ' export const a = 1;',
    '+export const b = 2;'
  ].join('\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [{
    filePath: 'src/ä.ts',
    hunkId: 'hunk-0',
    kind: 'added',
    span: { startLine: 2, endLine: 2 },
    hunkSpan: { startLine: 1, endLine: 2 }
  }]);
});

test('S1(g): header-only hunks preserve legacy header range compatibility', () => {
  const diff = '+++ b/src/untracked.ts\n@@ -0,0 +1,42 @@\n';
  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [{
    filePath: 'src/untracked.ts',
    hunkId: 'hunk-0',
    kind: 'added',
    span: { startLine: 1, endLine: 42 },
    hunkSpan: { startLine: 1, endLine: 42 }
  }]);
});

test('S1(h): "\\ No newline at end of file" marker does not break hunk counting or line numbers', () => {
  const diff = [
    'diff --git a/src/eof.ts b/src/eof.ts',
    '--- a/src/eof.ts',
    '+++ b/src/eof.ts',
    '@@ -1,2 +1,2 @@',
    ' export const a = 1;',
    '-export const b = 2;',
    '\\ No newline at end of file',
    '+export const b = 3;',
    '\\ No newline at end of file',
    'diff --git a/src/next.ts b/src/next.ts',
    '--- a/src/next.ts',
    '+++ b/src/next.ts',
    '@@ -1,1 +1,2 @@',
    ' export const c = 1;',
    '+export const d = 2;'
  ].join('\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [
    {
      filePath: 'src/eof.ts',
      hunkId: 'hunk-0',
      kind: 'added',
      span: { startLine: 2, endLine: 2 },
      hunkSpan: { startLine: 1, endLine: 2 }
    },
    {
      filePath: 'src/next.ts',
      hunkId: 'hunk-1',
      kind: 'added',
      span: { startLine: 2, endLine: 2 },
      hunkSpan: { startLine: 1, endLine: 2 }
    }
  ]);
});

test('S1(i): CRLF line endings parse identically to LF', () => {
  const diff = [
    'diff --git a/src/crlf.ts b/src/crlf.ts',
    '--- a/src/crlf.ts',
    '+++ b/src/crlf.ts',
    '@@ -1,2 +1,3 @@',
    ' const a = 1;',
    '+const b = 2;',
    ' const c = 3;'
  ].join('\r\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [{
    filePath: 'src/crlf.ts',
    hunkId: 'hunk-0',
    kind: 'added',
    span: { startLine: 2, endLine: 2 },
    hunkSpan: { startLine: 1, endLine: 3 }
  }]);
});

test('S1(j): rename-only and mode-only diffs record file identity with zero lines (empty span)', () => {
  const diff = [
    'diff --git a/src/oldName.ts b/src/newName.ts',
    'similarity index 100%',
    'rename from src/oldName.ts',
    'rename to src/newName.ts',
    'diff --git a/src/exec.ts b/src/exec.ts',
    'old mode 100644',
    'new mode 100755'
  ].join('\n');

  const regions = evidence.parseUnifiedDiff(diff);
  assert.deepEqual(regions, [
    {
      filePath: 'src/newName.ts',
      hunkId: 'hunk-0',
      kind: 'metadata',
      span: { startLine: 1, endLine: 0 }
    },
    {
      filePath: 'src/exec.ts',
      hunkId: 'hunk-1',
      kind: 'metadata',
      span: { startLine: 1, endLine: 0 }
    }
  ]);
});
