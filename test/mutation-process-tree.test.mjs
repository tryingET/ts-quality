import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { distModule, importDist } from './helpers.mjs';
import { alive, fixture } from './process-tree-fixture.mjs';

// AK11692: a test command runs in its own process group, and the whole group is gone when runCommand returns.
// Before, a timeout signalled only the direct child, so npm -> vitest fork workers kept running and leaked memory.
const execution = await importDist('packages', 'ts-mutate', 'src', 'execution.js');
const skip = process.platform === 'win32' ? 'process groups are POSIX only' : false;

test('Given a test command whose grandchild ignores SIGTERM, When the command times out, Then the whole process tree is gone', { skip }, (t) => {
  const { root, pidFile } = fixture(t, { parentHangs: true, grandchildStdio: 'inherit' });
  const outcome = execution.runCommand(root, [process.execPath, 'parent.js'], 2_000);
  assert.equal(outcome.receipt.status, 'timeout');
  assert.equal(outcome.errorKind, 'timeout');
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  assert.ok(pid > 0);
  assert.equal(alive(pid), false, `grandchild ${pid} still runs after the timeout`);
});

test('Given a passing test command that leaves a background grandchild, When it exits, Then the grandchild is gone too', { skip }, (t) => {
  const { root, pidFile } = fixture(t, { parentHangs: false, grandchildStdio: 'ignore' });
  const outcome = execution.runCommand(root, [process.execPath, 'parent.js'], 10_000);
  assert.equal(outcome.receipt.status, 'pass');
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  assert.ok(pid > 0);
  assert.equal(alive(pid), false, `grandchild ${pid} still runs after the command exited`);
});

async function waitUntil(predicate, ms) {
  const deadline = Date.now() + ms;
  while (!predicate() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return predicate();
}

// ts-quality itself runs in a child here, as the leader of its own group, so the test can act like a terminal.
async function interruptedRun(t, interrupt) {
  const { root, pidFile } = fixture(t, { parentHangs: true, grandchildStdio: 'inherit' });
  const runner = [
    `const execution = require(${JSON.stringify(distModule('packages', 'ts-mutate', 'src', 'execution.js'))});`,
    `execution.runCommand(${JSON.stringify(root)}, [process.execPath, 'parent.js'], 60000);`
  ].join(' ');
  const tsQuality = spawn(process.execPath, ['-e', runner], { detached: true, stdio: 'ignore' });
  t.after(() => {
    try {
      process.kill(-tsQuality.pid, 'SIGKILL');
    } catch {}
  });
  assert.ok(await waitUntil(() => fs.existsSync(pidFile) && fs.readFileSync(pidFile, 'utf8').length > 0, 10_000), 'grandchild never started');
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  interrupt(tsQuality.pid);
  assert.ok(await waitUntil(() => !alive(pid), 8_000), `grandchild ${pid} still runs after ts-quality was interrupted`);
}

test('Given a hanging test command, When Ctrl-C reaches the ts-quality process group, Then the command tree is gone', { skip }, async (t) => {
  await interruptedRun(t, (pid) => process.kill(-pid, 'SIGINT'));
});

test('Given a hanging test command, When ts-quality is killed outright, Then the command tree is gone', { skip }, async (t) => {
  await interruptedRun(t, (pid) => process.kill(pid, 'SIGKILL'));
});

test('Given a missing executable, When it runs, Then it is a command-missing error', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tsq-process-tree-'));
  try {
    const outcome = execution.runCommand(root, ['ts-quality-no-such-command-ak11692'], 5_000);
    assert.equal(outcome.receipt.status, 'error');
    assert.equal(outcome.errorKind, 'command-missing');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('Given a command that exits with a code or dies by a signal, When it runs, Then the code or signal reaches the receipt', { skip }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tsq-process-tree-'));
  try {
    const failed = execution.runCommand(root, [process.execPath, '-e', 'console.log("out"); console.error("err"); process.exit(3)'], 5_000);
    assert.equal(failed.receipt.status, 'fail');
    assert.equal(failed.receipt.exitCode, 3);
    assert.match(failed.receipt.details, /out[\s\S]*err/);
    const killed = execution.runCommand(root, [process.execPath, '-e', 'process.kill(process.pid, "SIGKILL")'], 5_000);
    assert.equal(killed.receipt.status, 'error');
    assert.equal(killed.errorKind, 'signal');
    assert.match(killed.receipt.details, /SIGKILL/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
