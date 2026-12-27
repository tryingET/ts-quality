import { spawnSync, type SpawnSyncReturns } from 'child_process';

/**
 * Runs a test command so that nothing it starts outlives it (AK11692).
 *
 * spawnSync's timeout signals only the direct child, so a timed-out `npm test` used to leave its runner's workers
 * running. On POSIX a small supervisor now starts the command as the leader of its own process group. The
 * supervisor stays in the caller's process group, so a Ctrl-C on ts-quality still reaches it. Whenever the
 * command ends, times out, or ts-quality goes away, the supervisor kills the whole group and waits for it to
 * exit. A process that starts its own session or group leaves the group and is not reached.
 */

export interface SupervisedCommand {
  result: SpawnSyncReturns<string>;
  /** The supervisor could not start the command (for example ENOENT); the command never ran. */
  spawnError?: { code?: string | undefined; message: string } | undefined;
}

/** Reaching the group after the command ends needs POSIX process groups; elsewhere the command runs directly. */
export const SUPERVISES_PROCESS_GROUPS = process.platform !== 'win32';
const SUPERVISED_ENV_KEY = 'TS_QUALITY_SUPERVISED_COMMAND_ENV';

// Plain CommonJS for `node -e`. Exit status reaches the caller unchanged: the command's exit code, or its
// terminating signal raised again on the supervisor. Spawn failures go to fd 3 as JSON, so they cannot be
// confused with anything the command prints or any code it exits with.
const SUPERVISOR_SOURCE = String.raw`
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

export function supervisedSpawnSync(
  executable: string,
  args: string[],
  options: { cwd: string; timeoutMs: number | undefined; env: Record<string, string | undefined> }
): SupervisedCommand {
  if (!SUPERVISES_PROCESS_GROUPS) {
    const result = spawnSync(executable, args, { cwd: options.cwd, encoding: 'utf8', timeout: options.timeoutMs, shell: true, env: options.env });
    return { result };
  }
  // The supervisor gets only the serialized command env, so NODE_OPTIONS or coverage settings meant for the
  // command do not apply to the supervisor itself. On timeout spawnSync sends it SIGTERM, and it cleans up.
  const result = spawnSync(process.execPath, ['-e', SUPERVISOR_SOURCE, '--', executable, ...args], {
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
    const parsed = JSON.parse(report) as { code?: string; message?: string };
    return { result, spawnError: { code: parsed.code, message: parsed.message ?? 'unknown test command error' } };
  } catch {
    return { result, spawnError: { message: report } };
  }
}
