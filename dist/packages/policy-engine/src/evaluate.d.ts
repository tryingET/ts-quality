import { type BehaviorClaim, type ComplexityEvidence, type ExecutionReceipt, type GovernanceFinding, type MutationResult, type TrendDelta, type RunArtifact, type Verdict, type Waiver } from '../../evidence-model/src/index';
export interface PolicyConfig {
    maxChangedCrap: number;
    minMutationScore: number;
    minMergeConfidence: number;
}
export interface PolicyInput {
    nowIso: string;
    policy: PolicyConfig;
    changedFiles?: RunArtifact['changedFiles'];
    changedRegions?: RunArtifact['changedRegions'];
    changedComplexity: ComplexityEvidence[];
    mutations: MutationResult[];
    mutationBaseline?: ExecutionReceipt;
    behaviorClaims: BehaviorClaim[];
    governance: GovernanceFinding[];
    waivers: Waiver[];
    previousRun?: Pick<RunArtifact, 'runId' | 'verdict' | 'mutations' | 'complexity'>;
}
/** An unregioned file is whole-file scope. Neither an empty diff nor an untyped legacy hunk proves absence of additions. */
export declare function isDeletionOrMetadataOnly({ changedFiles, changedRegions }: Pick<PolicyInput, 'changedFiles' | 'changedRegions'>): boolean;
export declare function defaultPolicy(): PolicyConfig;
export declare function evaluatePolicy(input: PolicyInput): {
    verdict: Verdict;
    trend?: TrendDelta;
};
