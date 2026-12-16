// Run from a built checkout on Node 22.18+ with TMPDIR set to a writable scratch directory.
// This prints facts from run.json, not a verdict about the entire checkout.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../../../dist/packages/ts-quality/src/cli.js', import.meta.url));
const file = 'src/shipping.ts';
const test = 'test/shipping.test.mjs';
const source = `export function freeShipping(total: number) {
  return total >= 50;
}
export function discount(total: number) {
  return total >= 100;
}
export function returnsAllowed(days: number) {
  return days <= 30;
}
`;
const diff = `--- a/${file}
+++ b/${file}
@@ -1,7 +1,7 @@
 export function freeShipping(total: number) {
-  return total > 50;
+  return total >= 50;
 }
 export function discount(total: number) {
   return total >= 100;
 }
 export function returnsAllowed(days: number) {
`;
const weak = `import assert from 'node:assert/strict';
import { freeShipping, discount, returnsAllowed } from '../src/shipping.ts';
assert.equal(freeShipping(49), false);
assert.equal(freeShipping(51), true);
`;
const strong = weak + 'assert.equal(freeShipping(50), true);\n';
const allRules = strong + 'assert.equal(discount(100), true);\nassert.equal(returnsAllowed(30), true);\n';

function check(root, id, changeSet, tests, maxSites) {
  writeFileSync(join(root, test), tests);
  writeFileSync(join(root, 'ts-quality.config.json'), JSON.stringify({
    sourcePatterns: ['src/**/*.ts'], testPatterns: ['test/**/*.mjs'], changeSet,
    mutations: { testCommand: ['node', '--test', test], coveredOnly: false, maxSites }
  }));
  execFileSync(process.execPath, [cli, 'check', '--run-id', id], { cwd: root });
  const run = JSON.parse(readFileSync(join(root, '.ts-quality', 'runs', id, 'run.json'), 'utf8'));
  assert.equal(run.mutationSelection.complete, true);
  assert.equal(run.mutationSelection.counts.discovered, 3);
  assert.equal(run.analysisWarnings?.some(w => w.code === 'diff-source-mismatch') ?? false, false);
  assert.equal(readFileSync(join(root, file), 'utf8'), source);
  return run;
}

function boundary(root, id, tests, expected) {
  const run = check(root, id, { diffFile: 'changes.diff' }, tests, 3);
  const omitted = run.mutationSelection.excluded.map(({ line, reason }) => [line, reason]);
  assert.deepEqual(omitted, [[5, 'outside-changed-hunks'], [8, 'outside-changed-hunks']]);
  assert.equal(run.mutations.length, 1);
  const { siteId, filePath, span, original, replacement, status, origin } = run.mutations[0];
  assert.deepEqual([filePath, span.startLine, original, replacement, status, origin],
    [file, 2, '>=', '>', expected, 'executed']);
  console.log(`${id}: ${filePath}:${span.startLine} ${original} → ${replacement} ${status}`);
  return siteId;
}

function budget(root, maxSites) {
  const run = check(root, `budget-${maxSites}`, { files: [file] }, allRules, maxSites);
  const { strata, selected, excluded } = run.mutationSelection;
  assert.deepEqual(strata, { total: 3, sampled: maxSites });
  assert.deepEqual(selected.map(site => site.line), [2, 5, 8].slice(0, maxSites));
  assert.deepEqual(run.mutations.map(m => m.status), Array(maxSites).fill('killed'));
  assert.deepEqual(excluded.map(site => [site.line, site.reason]), maxSites === 2 ? [[8, 'budget-sites']] : []);
  const warning = run.analysisWarnings?.find(item => item.code === 'unsampled-mutation-strata');
  assert.equal(Boolean(warning), maxSites === 2);
  console.log(`maxSites ${maxSites}: ${strata.sampled} of ${strata.total} functions sampled; lines ${selected.map(s => s.line).join(', ')}`);
  if (warning) console.log(warning.message);
}

assert.ok(process.features.typescript, 'Use Node 22.18+ with native TypeScript support.');
assert.ok(process.env.TMPDIR, 'Set TMPDIR to a writable scratch directory.');
const scratch = realpathSync(process.env.TMPDIR);
assert.doesNotMatch(scratch, /^\/tmp(?:\/|$)/, 'Choose scratch outside /tmp.');
const root = mkdtempSync(join(scratch, 'tsq-checkout-'));
try {
  for (const dir of ['src', 'test']) mkdirSync(join(root, dir));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'checkout', private: true, type: 'module' }));
  writeFileSync(join(root, file), source);
  writeFileSync(join(root, 'changes.diff'), diff);
  const before = boundary(root, 'without-50', weak, 'survived');
  const after = boundary(root, 'with-50', strong, 'killed');
  assert.equal(before, after);
  budget(root, 2);
  budget(root, 3);
} finally {
  rmSync(root, { recursive: true, force: true });
}
