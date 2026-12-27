import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Shared by the AK11692 and AK11770 process-tree tests: a command whose grandchild must not outlive it.

export function alive(pid) {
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
export function fixture(t, { parentHangs, grandchildStdio }) {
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
