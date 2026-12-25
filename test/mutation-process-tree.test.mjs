import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { distModule, importDist } from './helpers.mjs';

// AK11692: a test command runs in its own process group, and the whole group is gone when runCommand returns.
// Before, a timeout signalled only the direct child, so npm -> vitest fork workers kept running and leaked memory.
const execution = await importDist('packages', 'ts-mutate', 'src', 'execution.js');
const skip = process.platform === 'win32' ? 'process groups are POSIX only' : false;

function alive(pid) {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  // A zombie still answers signal 0 until its new parent reaps it; it no longer runs or holds memory.
  try {
    return !/^\d+ \(.*\) Z/.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8'));
  } catch {
    return true;
  }
}

// parent.js starts a grandchild that ignores SIGTERM and writes its pid, then exits or hangs as asked.
function fixture(t, { parentHangs, grandchildStdio }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tsq-process-tree-'));
  const pidFile = path.join(root, 'grandchild.pid');
  t.after(() => {
    const pid = fs.existsSync(pidFile) ? Number(fs.readFileSync(pidFile, 'utf8')) : 0;
    if (pid && alive(pid)) {
      process.kill(pid, 'SIGKILL');
    }
    fs.rmSync(root, { recursive: true, force: true });
  });
  const grandchild = [
    "process.on('SIGTERM', () => {});",
    `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));`,
    'setInterval(() => {}, 1000);'
  ].join(' ');
  fs.writeFileSync(path.join(root, 'parent.js'), [
    "const { spawn } = require('child_process');",
    "const fs = require('fs');",
    `spawn(process.execPath, ['-e', ${JSON.stringify(grandchild)}], { stdio: '${grandchildStdio}' }).unref();`,
    `const deadline = Date.now() + 5000;`,
    `const waitForPid = () => fs.existsSync(${JSON.stringify(pidFile)}) || Date.now() > deadline ? done() : setTimeout(waitForPid, 20);`,
    `const done = () => ${parentHangs ? 'setInterval(() => {}, 1000)' : 'process.exit(0)'};`,
    'waitForPid();',
    ''
  ].join('\n'));
  return { root, pidFile };
}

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
