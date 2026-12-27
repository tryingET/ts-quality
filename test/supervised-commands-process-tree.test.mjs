import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { importDist, tempCopyOfFixture } from './helpers.mjs';
import { alive, fixture } from './process-tree-fixture.mjs';

// AK11770: coverage.generateCommand and execution-witness commands run under the AK11692 process-group supervisor.
// Before, their spawnSync timeout signalled only the direct child, so a timed-out coverage or witness run left
// its workers running.
const analysis = await importDist('packages', 'ts-quality', 'src', 'analysis.js');
const witnessCommands = await importDist('packages', 'ts-quality', 'src', 'witness-commands.js');
const skip = process.platform === 'win32' ? 'process groups are POSIX only' : false;

// The command and its pid file live outside the target repo, so they cannot change the witness's bound inputs.
function governedApp(t) {
  const root = tempCopyOfFixture('governed-app');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

test('Given a coverage.generateCommand whose grandchild ignores SIGTERM, When it times out, Then the whole process tree is gone', { skip }, (t) => {
  const root = governedApp(t);
  const { root: commandDir, pidFile } = fixture(t, { parentHangs: true, grandchildStdio: 'inherit' });
  fs.rmSync(path.join(root, 'coverage'), { recursive: true, force: true });
  const configPath = path.join(root, 'ts-quality.config.ts');
  fs.writeFileSync(configPath, fs.readFileSync(configPath, 'utf8').replace(
    "coverage: { lcovPath: 'coverage/lcov.info' },",
    `coverage: { lcovPath: 'coverage/lcov.info', generateCommand: ${JSON.stringify([process.execPath, path.join(commandDir, 'parent.js')])}, generateTimeoutMs: 2000 },`
  ), 'utf8');
  assert.throws(
    () => analysis.buildAnalysisManifest(root, { changedFiles: ['src/auth/token.js'], generateCoverage: true }),
    /coverage generation command timeout/
  );
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  assert.ok(pid > 0);
  assert.equal(alive(pid), false, `grandchild ${pid} still runs after the coverage command timed out`);
});

test('Given an execution-witness command whose grandchild ignores SIGTERM, When it times out, Then the whole process tree is gone', { skip }, (t) => {
  const root = governedApp(t);
  const { root: commandDir, pidFile } = fixture(t, { parentHangs: true, grandchildStdio: 'inherit' });
  const outcome = witnessCommands.runExecutionWitnessCommand(root, {
    invariantId: 'auth.refresh.validity',
    scenarioId: 'expired-boundary',
    sourceFiles: ['src/auth/token.js'],
    outputPath: '.ts-quality/witnesses/process-tree.json',
    command: [process.execPath, path.join(commandDir, 'parent.js')],
    timeoutMs: 2000
  });
  assert.equal(outcome.receipt.status, 'timeout', outcome.receipt.details);
  assert.equal(outcome.witness.status, 'fail');
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  assert.ok(pid > 0);
  assert.equal(alive(pid), false, `grandchild ${pid} still runs after the witness command timed out`);
});

test('Given a passing witness command that leaves a background grandchild, When it exits, Then the grandchild is gone too', { skip }, (t) => {
  const root = governedApp(t);
  const { root: commandDir, pidFile } = fixture(t, { parentHangs: false, grandchildStdio: 'ignore' });
  const outcome = witnessCommands.runExecutionWitnessCommand(root, {
    invariantId: 'auth.refresh.validity',
    scenarioId: 'expired-boundary',
    sourceFiles: ['src/auth/token.js'],
    outputPath: '.ts-quality/witnesses/process-tree.json',
    command: [process.execPath, path.join(commandDir, 'parent.js')]
  });
  assert.equal(outcome.receipt.status, 'pass', outcome.receipt.details);
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  assert.equal(alive(pid), false, `grandchild ${pid} still runs after the witness command exited`);
});

test('Given a missing witness executable, When it runs, Then the receipt is an error that names the spawn failure', (t) => {
  const root = governedApp(t);
  const outcome = witnessCommands.runExecutionWitnessCommand(root, {
    invariantId: 'auth.refresh.validity',
    scenarioId: 'expired-boundary',
    sourceFiles: ['src/auth/token.js'],
    outputPath: '.ts-quality/witnesses/missing.json',
    command: ['ts-quality-no-such-command-ak11770'],
    timeoutMs: 5000
  });
  assert.equal(outcome.receipt.status, 'error');
  assert.match(outcome.receipt.details, /ENOENT/);
});
