import { type BehaviorClaim, type ComplexityEvidence, type ExecutionReceipt, type GovernanceFinding, type MutationResult, type TrendDelta, type RunArtifact, type Verdict, type Waiver } from '../../evidence-model/src/index';
export interface PolicyConfig {
    maxChangedCrap: number;
    minMutationScore: number;
    minMergeConfidence: number;
}
export interface PolicyInput {
    nowIso: string;
    policy: PolicyConfig;
    changedComplexity: ComplexityEvidence[];
    mutations: MutationResult[];
    mutationBaseline?: ExecutionReceipt;
    behaviorClaims: BehaviorClaim[];
    governance: GovernanceFinding[];
    waivers: Waiver[];
    previousRun?: Pick<RunArtifact, 'runId' | 'verdict' | 'mutations' | 'complexity'>;
}
export declare function defaultPolicy(): PolicyConfig;
export declare function evaluatePolicy(input: PolicyInput): {
    verdict: Verdict;
    trend?: TrendDelta;
};
