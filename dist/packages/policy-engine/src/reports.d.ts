import { type RunArtifact } from '../../evidence-model/src/index';
export declare const MUTATION_NOT_APPLICABLE = "Mutation: not applicable (n/a; deletion or metadata regions only, no added lines).";
export declare function renderPrSummary(run: Pick<RunArtifact, 'changedFiles' | 'behaviorClaims' | 'mutations' | 'complexity' | 'verdict'>): string;
export declare function renderExplainText(run: Pick<RunArtifact, 'runId' | 'changedFiles' | 'behaviorClaims' | 'governance' | 'verdict' | 'executionWitnesses' | 'mutations' | 'analysisWarnings' | 'nextEvidenceAction'>): string;
export declare function renderMarkdownReport(run: RunArtifact): string;
