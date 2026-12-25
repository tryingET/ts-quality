"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUPERVISES_PROCESS_GROUPS = void 0;
exports.supervisedSpawnSync = supervisedSpawnSync;
const child_process_1 = require("child_process");
/** Reaching the group after the command ends needs POSIX process groups; elsewhere the command runs directly. */
exports.SUPERVISES_PROCESS_GROUPS = process.platform !== 'win32';
const SUPERVISED_ENV_KEY = 'TS_QUALITY_SUPERVISED_COMMAND_ENV';
// Plain CommonJS for `node -e`. Exit status reaches the caller unchanged: the command's exit code, or its
// terminating signal raised again on the supervisor. Spawn failures go to fd 3 as JSON, so they cannot be
// confused with anything the command prints or any code it exits with.
const SUPERVISOR_SOURCE = String.raw `
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const [executable, ...args] = process.argv.slice(1);
const env = JSON.parse(process.env.${SUPERVISED_ENV_KEY});
const parentPid = process.ppid;
let child;
let finishing = false;
function groupAlive(pid) {
  try { process.kill(-pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
}
function finish(exit) {
  if (finishing) return;
  finishing = true;
  const pid = child && child.pid;
  if (pid) { try { process.kill(-pid, 'SIGKILL'); } catch {} }
  const deadline = Date.now() + 5000;
  const wait = () => (pid && groupAlive(pid) && Date.now() < deadline ? setTimeout(wait, 20) : exit());
  wait();
}
function exitLike(code, signal) {
  if (signal) {
    process.removeAllListeners(signal);
    try { process.kill(process.pid, signal); } catch {}
  }
  process.exit(typeof code === 'number' ? code : 1);
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => finish(() => exitLike(undefined, signal)));
}
setInterval(() => { if (process.ppid !== parentPid) finish(() => process.exit(1)); }, 250);
child = spawn(executable, args, { stdio: 'inherit', detached: true, env });
child.on('error', (error) => {
  fs.writeSync(3, JSON.stringify({ code: error.code, message: error.message }));
  finish(() => process.exit(1));
});
child.on('exit', (code, signal) => finish(() => exitLike(code, signal)));
`;
function supervisedSpawnSync(executable, args, options) {
    if (!exports.SUPERVISES_PROCESS_GROUPS) {
        const result = (0, child_process_1.spawnSync)(executable, args, { cwd: options.cwd, encoding: 'utf8', timeout: options.timeoutMs, shell: true, env: options.env });
        return { result };
    }
    // The supervisor gets only the serialized command env, so NODE_OPTIONS or coverage settings meant for the
    // command do not apply to the supervisor itself. On timeout spawnSync sends it SIGTERM, and it cleans up.
    const result = (0, child_process_1.spawnSync)(process.execPath, ['-e', SUPERVISOR_SOURCE, '--', executable, ...args], {
        cwd: options.cwd,
        encoding: 'utf8',
        timeout: options.timeoutMs,
        killSignal: 'SIGTERM',
        stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
        env: { [SUPERVISED_ENV_KEY]: JSON.stringify(options.env) }
    });
    const report = typeof result.output?.[3] === 'string' ? result.output[3].trim() : '';
    if (!report) {
        return { result };
    }
    try {
        const parsed = JSON.parse(report);
        return { result, spawnError: { code: parsed.code, message: parsed.message ?? 'unknown test command error' } };
    }
    catch {
        return { result, spawnError: { message: report } };
    }
}
//# sourceMappingURL=process-group.js.map