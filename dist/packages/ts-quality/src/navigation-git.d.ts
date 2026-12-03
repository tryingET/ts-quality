export interface GitFileFacts {
    filePath: string;
    commitsSinceHorizon: number;
    lastCommitAt: string | null;
    authorCount: number;
    uncommittedChanges: boolean;
    untracked: boolean;
    renamedFrom?: string | undefined;
}
export interface GitContext {
    available: boolean;
    reason?: 'git-unavailable' | 'not-a-git-repository' | 'horizon-not-in-history' | 'horizon-not-ancestor' | undefined;
    horizon: string;
    horizonCommit?: string | undefined;
    head?: string | undefined;
    shallow?: boolean | undefined;
    note: string;
    files: GitFileFacts[];
    hints: Array<{
        filePath: string;
        hint: 'uncommitted-changes' | 'high-churn' | 'renamed';
    }>;
}
/** Read-only Git facts for the given files, pinned to an explicit ancestor commit. Facts, not evidence. */
export declare function collectGitContext(rootDir: string, horizon: string, files: string[]): GitContext;
