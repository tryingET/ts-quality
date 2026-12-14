import { type RunArtifact } from '../../evidence-model/src/index';
import type { GitContext } from './navigation-git';
import type { InterventionLineage } from './navigation-lineage';
export type { GitContext, GitFileFacts } from './navigation-git';
export { collectGitContext } from './navigation-git';
export type { InterventionLineage, LineageContextChange, LineageSite } from './navigation-lineage';
export { compareInterventionLineage } from './navigation-lineage';
/**
 * Derived, read-only navigation over one run: a versioned blocking summary and action queue, optional
 * intervention lineage against an earlier run, and optional Git facts. It never changes the run, the protected
 * nextEvidenceAction.primaryAction, or any decision; experiments are inert argv suggestions.
 */
export type NavigationClass = 'evidence-invalidity' | 'governance-veto' | 'legitimacy-denial' | 'behavioral-counterexample' | 'coverage-witness-insufficiency' | 'policy-burden' | 'context-suggestion';
type Severity = 'blocking' | 'warning' | 'info';
export interface NavigationExperiment {
    argv: string[];
    cwd: '.';
    inputs: string[];
    stopCriteria: string;
    executed: false;
}
export interface NavigationItem {
    class: NavigationClass;
    severity: Severity;
    scope: string[];
    identity: string;
    why: string;
    experiment?: NavigationExperiment | undefined;
    orderKey: [number, number, string, string];
}
export interface DriftFact {
    subject: string;
    expected: string;
    actual: string;
}
export interface AuthorizationFact {
    identity: string;
    outcome: string;
    reasons: string[];
}
export interface NavigationProjection {
    version: '1';
    kind: 'ts-quality-navigation';
    runId: string;
    derived: true;
    mutationEvidence?: RunArtifact['verdict']['mutationEvidence'];
    primaryAction: {
        kind: string;
        title: string;
        source: string;
    } | null;
    headline: {
        class: NavigationClass | 'none';
        identity: string;
        why: string;
    };
    orderingExplanation: string;
    queue: NavigationItem[];
    comparisons: Array<{
        type: 'cache-reuse' | 'aggregate-trend' | 'intervention-lineage';
        basis: string;
        claim: string;
    }>;
    lineage?: InterventionLineage | undefined;
    context?: {
        git: GitContext;
    } | undefined;
}
export declare function buildNavigation(input: {
    run: RunArtifact;
    drift: DriftFact[];
    authorizations: AuthorizationFact[];
    lineage?: InterventionLineage | undefined;
    git?: GitContext | undefined;
}): NavigationProjection;
export declare function renderNavigationText(nav: NavigationProjection): string;
