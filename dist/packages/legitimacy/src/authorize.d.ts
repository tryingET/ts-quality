import { type Agent, type Attestation, type AuthorizationDecision, type ConstitutionRule, type OverrideRecord, type RunArtifact } from '../../evidence-model/src/index';
export interface ChangeBundle {
    version: '1';
    kind: 'change-bundle';
    action: string;
    agentId: string;
    runId: string;
    createdAt: string;
    changedFiles: string[];
    fileDigests: Record<string, string>;
    runDigest: string;
}
export declare function buildChangeBundle(rootDir: string, run: RunArtifact, agentId: string, action: string): ChangeBundle;
export declare function authorizeChange(agentId: string, action: string, bundle: ChangeBundle, run: RunArtifact, agents: Agent[], constitution: ConstitutionRule[], attestations: Attestation[], overrides: OverrideRecord[]): AuthorizationDecision;
