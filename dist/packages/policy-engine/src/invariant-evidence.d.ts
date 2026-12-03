import { type BehaviorClaim, type RunArtifact } from '../../evidence-model/src/index';
export declare function isRiskyInvariantClaim(claim: BehaviorClaim): boolean;
export declare function invariantModeSummary(claim: BehaviorClaim): string | undefined;
export declare function riskyInvariantReasonLines(claims: BehaviorClaim[]): string[];
export declare function findFirstRiskyInvariantClaim(run: Pick<RunArtifact, 'behaviorClaims'>): BehaviorClaim | undefined;
export declare function renderConciseInvariantProvenance(claim: BehaviorClaim, options?: {
    linePrefix?: string;
    maxSignals?: number;
}): string[];
export declare function renderInvariantEvidenceSummary(claim: BehaviorClaim, indent?: string): string[];
