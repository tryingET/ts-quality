import { type Attestation } from '../../evidence-model/src/index';
export { applyAmendment, evaluateAmendment } from './amendments';
export type { ChangeBundle } from './authorize';
export { authorizeChange, buildChangeBundle } from './authorize';
export declare function parseAttestationRecord(value: unknown): {
    ok: true;
    attestation: Attestation;
} | {
    ok: false;
    reason: string;
};
export declare function generateKeyPair(): {
    publicKeyPem: string;
    privateKeyPem: string;
};
export declare function runScopedArtifactReference(subjectFile: string): {
    runId: string;
    artifactName: string;
} | undefined;
export declare function validateRenderableAttestationContract(attestation: {
    issuer: string;
    payload?: Record<string, unknown> | undefined;
}, options?: {
    requireSubjectFile?: boolean;
}): {
    ok: true;
    context: {
        issuer?: string;
        subjectFile?: string;
        runId?: string;
        artifactName?: string;
    };
} | {
    ok: false;
    reason: string;
    context: {
        issuer?: string;
        subjectFile?: string;
        runId?: string;
        artifactName?: string;
    };
};
export declare function signCanonicalAttestation(unsigned: Attestation, privateKeyPem: string): Attestation;
export declare function signAttestation(subject: {
    subjectType: string;
    subjectDigest: string;
    issuer: string;
    claims: string[];
    payload?: Record<string, unknown>;
    keyId: string;
    privateKeyPem: string;
    issuedAt?: string;
}): Attestation;
export declare function verifyAttestation(attestation: Attestation, trustedKeys: Record<string, string>): {
    ok: boolean;
    reason: string;
};
export declare function loadTrustedKeys(keyDir: string): Record<string, string>;
export declare function saveAttestation(filePath: string, attestation: Attestation): void;
