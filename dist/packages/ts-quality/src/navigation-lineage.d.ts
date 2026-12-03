import { type RunArtifact } from '../../evidence-model/src/index';
export type LineageContextChange = 'test-deleted' | 'undeclared-test-change' | 'declared-test-unchanged' | 'source-changed' | 'support-file-changed' | 'config-changed' | 'tool-changed' | 'command-changed' | 'timeout-changed' | 'runtime-changed' | 'environment-changed' | 'dependency-changed' | 'policy-changed';
export interface LineageSite {
    siteId: string;
    filePath: string;
    line: number | null;
    original: string | null;
    replacement: string | null;
    status: 'observed-kill-after-declared-intervention' | 'killed-with-context-change' | 'still-survived' | 'unknown';
    reason?: 'no-execution-context' | 'outside-after-scope' | 'site-identity-missing' | 'not-selected-after' | 'no-verdict-after' | 'cached-after' | 'baseline-not-green-after' | undefined;
    contextChanges: LineageContextChange[];
    statement: string;
    clearsObligation: boolean;
}
export interface InterventionLineage {
    comparison: 'intervention-lineage';
    beforeRunId: string;
    afterRunId: string;
    declaredTests: string[];
    contextChanges: LineageContextChange[];
    sites: LineageSite[];
    clearsBroaderInvariants: false;
    note: string;
}
/**
 * Compares an observed survivor in `before` with the same site in `after`. A site counts as cleared only when it
 * was freshly executed and killed behind a green baseline, its identity and source are unchanged, and the only
 * context change is an edit to the declared test files.
 */
export declare function compareInterventionLineage(before: RunArtifact, after: RunArtifact, declaredTests: string[]): InterventionLineage;
