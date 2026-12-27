import { type SpawnSyncReturns } from 'child_process';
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
    spawnError?: {
        code?: string | undefined;
        message: string;
    } | undefined;
}
/** Reaching the group after the command ends needs POSIX process groups; elsewhere the command runs directly. */
export declare const SUPERVISES_PROCESS_GROUPS: boolean;
export declare function supervisedSpawnSync(executable: string, args: string[], options: {
    cwd: string;
    timeoutMs: number | undefined;
    env: Record<string, string | undefined>;
}): SupervisedCommand;
