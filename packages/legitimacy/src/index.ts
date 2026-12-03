import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  type Attestation,
  normalizePath,
  stableStringify,
  validateAttestationMetadata,
  writeJson
} from '../../evidence-model/src/index';

export { applyAmendment, evaluateAmendment } from './amendments';
export type { ChangeBundle } from './authorize';
export { authorizeChange, buildChangeBundle } from './authorize';

function canonicalBytes(value: unknown): Uint8Array {
  return Buffer.from(stableStringify(value), 'utf8');
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function parseAttestationRecord(value: unknown): { ok: true; attestation: Attestation } | { ok: false; reason: string } {
  if (!value || typeof value !== 'object') {
    return { ok: false, reason: 'invalid attestation shape: expected object' };
  }
  const candidate = value as Record<string, unknown>;
  const signature = candidate['signature'];
  const version = candidate['version'];
  const kind = candidate['kind'];
  const issuer = candidate['issuer'];
  const subjectType = candidate['subjectType'];
  const subjectDigest = candidate['subjectDigest'];
  const claims = candidate['claims'];
  const issuedAt = candidate['issuedAt'];
  const payload = candidate['payload'];
  if (version !== '1' || kind !== 'attestation') {
    return { ok: false, reason: 'invalid attestation shape: version/kind mismatch' };
  }
  if (typeof issuer !== 'string' || typeof subjectType !== 'string' || typeof subjectDigest !== 'string' || !isStringArray(claims) || typeof issuedAt !== 'string') {
    return { ok: false, reason: 'invalid attestation shape: missing issuer, subject, claims, or issuedAt' };
  }
  if (!signature || typeof signature !== 'object') {
    return { ok: false, reason: 'invalid attestation shape: missing signature' };
  }
  const signatureRecord = signature as Record<string, unknown>;
  if (signatureRecord['algorithm'] !== 'ed25519' || typeof signatureRecord['keyId'] !== 'string' || typeof signatureRecord['value'] !== 'string') {
    return { ok: false, reason: 'invalid attestation shape: malformed signature' };
  }
  if (payload !== undefined && (typeof payload !== 'object' || payload === null || Array.isArray(payload))) {
    return { ok: false, reason: 'invalid attestation shape: payload must be an object when present' };
  }
  return { ok: true, attestation: candidate as unknown as Attestation };
}

export function generateKeyPair(): { publicKeyPem: string; privateKeyPem: string } {
  const pair = crypto.generateKeyPairSync('ed25519');
  return {
    publicKeyPem: pair.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    privateKeyPem: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
  };
}

export function runScopedArtifactReference(subjectFile: string): { runId: string; artifactName: string } | undefined {
  const match = /^\.ts-quality\/runs\/([^/]+)\/(.+)$/.exec(normalizePath(subjectFile));
  if (!match || !match[2]) {
    return undefined;
  }
  return {
    runId: match[1] ?? '',
    artifactName: match[2] ?? ''
  };
}

export function validateRenderableAttestationContract(attestation: { issuer: string; payload?: Record<string, unknown> | undefined }, options?: { requireSubjectFile?: boolean }): { ok: true; context: { issuer?: string; subjectFile?: string; runId?: string; artifactName?: string } } | { ok: false; reason: string; context: { issuer?: string; subjectFile?: string; runId?: string; artifactName?: string } } {
  const context: { issuer?: string; subjectFile?: string; runId?: string; artifactName?: string } = {};
  const payload = attestation.payload ?? {};
  const issuerIssue = validateAttestationMetadata(attestation.issuer, 'attestation issuer', { trimEmpty: true });
  if (!issuerIssue) {
    context.issuer = attestation.issuer;
  }

  const hasSubjectFile = Object.prototype.hasOwnProperty.call(payload, 'subjectFile');
  const hasRunId = Object.prototype.hasOwnProperty.call(payload, 'runId');
  const hasArtifactName = Object.prototype.hasOwnProperty.call(payload, 'artifactName');
  const requireSubjectFile = options?.requireSubjectFile ?? false;

  const rawSubjectFile = payload['subjectFile'];
  const rawRunId = payload['runId'];
  const rawArtifactName = payload['artifactName'];

  let subjectIssue: string | undefined;
  let normalizedSubject: string | undefined;

  if (hasSubjectFile && rawSubjectFile !== undefined && typeof rawSubjectFile !== 'string') {
    subjectIssue = 'attestation payload subjectFile must be a string';
  } else if (typeof rawSubjectFile === 'string') {
    if (rawSubjectFile.trim().length === 0) {
      subjectIssue = 'subject file missing from attestation payload';
    } else if (path.isAbsolute(rawSubjectFile)) {
      subjectIssue = 'subject file must be repo-relative';
    } else {
      const subjectFileIssue = validateAttestationMetadata(rawSubjectFile, 'attestation payload subjectFile', { trimEmpty: true });
      if (subjectFileIssue) {
        subjectIssue = subjectFileIssue;
      } else {
        normalizedSubject = normalizePath(rawSubjectFile);
        context.subjectFile = normalizedSubject;
      }
    }
  } else if (requireSubjectFile) {
    subjectIssue = 'subject file missing from attestation payload';
  }

  const scopedSubject = normalizedSubject ? runScopedArtifactReference(normalizedSubject) : undefined;
  if (scopedSubject) {
    context.runId = scopedSubject.runId;
    context.artifactName = scopedSubject.artifactName;
  }

  if (!subjectIssue) {
    if (hasRunId && rawRunId !== undefined && typeof rawRunId !== 'string') {
      subjectIssue = 'attestation payload runId must be a string';
    } else if (typeof rawRunId === 'string') {
      const runIdIssue = validateAttestationMetadata(rawRunId, 'attestation payload runId', { trimEmpty: true });
      if (runIdIssue) {
        subjectIssue = runIdIssue;
      } else if (!scopedSubject) {
        subjectIssue = 'attestation payload runId requires a run-scoped subject path';
      } else if (rawRunId !== scopedSubject.runId) {
        subjectIssue = 'attestation payload runId does not match subject path';
      }
    }
  }

  if (!subjectIssue) {
    if (hasArtifactName && rawArtifactName !== undefined && typeof rawArtifactName !== 'string') {
      subjectIssue = 'attestation payload artifactName must be a string';
    } else if (typeof rawArtifactName === 'string') {
      const artifactNameIssue = validateAttestationMetadata(rawArtifactName, 'attestation payload artifactName', { trimEmpty: true });
      if (artifactNameIssue) {
        subjectIssue = artifactNameIssue;
      } else if (!scopedSubject) {
        subjectIssue = 'attestation payload artifactName requires a run-scoped subject path';
      } else if (rawArtifactName !== scopedSubject.artifactName) {
        subjectIssue = 'attestation payload artifactName does not match subject path';
      }
    }
  }

  if (issuerIssue) {
    return { ok: false, reason: issuerIssue, context };
  }
  if (subjectIssue) {
    return { ok: false, reason: subjectIssue, context };
  }
  return { ok: true, context };
}

export function signCanonicalAttestation(unsigned: Attestation, privateKeyPem: string): Attestation {
  const payload = {
    ...unsigned,
    signature: {
      ...unsigned.signature,
      value: ''
    }
  };
  const signature = crypto.sign(null, canonicalBytes(payload), privateKeyPem);
  return {
    ...payload,
    signature: {
      ...payload.signature,
      value: signature.toString('base64')
    }
  };
}

export function signAttestation(subject: { subjectType: string; subjectDigest: string; issuer: string; claims: string[]; payload?: Record<string, unknown>; keyId: string; privateKeyPem: string; issuedAt?: string; }): Attestation {
  const payload = subject.payload ?? {};
  const renderableContract = validateRenderableAttestationContract({ issuer: subject.issuer, payload }, {
    requireSubjectFile: Object.prototype.hasOwnProperty.call(payload, 'subjectFile') || Object.prototype.hasOwnProperty.call(payload, 'runId') || Object.prototype.hasOwnProperty.call(payload, 'artifactName')
  });
  if (!renderableContract.ok) {
    throw new Error(renderableContract.reason);
  }
  const unsigned: Attestation = {
    version: '1',
    kind: 'attestation',
    issuer: subject.issuer,
    subjectType: subject.subjectType,
    subjectDigest: subject.subjectDigest,
    claims: subject.claims,
    issuedAt: subject.issuedAt ?? new Date().toISOString(),
    payload,
    signature: {
      algorithm: 'ed25519',
      keyId: subject.keyId,
      value: ''
    }
  };
  return signCanonicalAttestation(unsigned, subject.privateKeyPem);
}

export function verifyAttestation(attestation: Attestation, trustedKeys: Record<string, string>): { ok: boolean; reason: string } {
  const parsed = parseAttestationRecord(attestation);
  if (!parsed.ok) {
    return { ok: false, reason: parsed.reason };
  }
  const verifiedAttestation = parsed.attestation;
  const publicKeyPem = trustedKeys[verifiedAttestation.signature.keyId];
  if (!publicKeyPem) {
    return { ok: false, reason: `Missing trusted public key for ${verifiedAttestation.signature.keyId}` };
  }
  const payload = {
    ...verifiedAttestation,
    signature: {
      ...verifiedAttestation.signature,
      value: ''
    }
  };
  const ok = crypto.verify(null, canonicalBytes(payload), publicKeyPem, Buffer.from(verifiedAttestation.signature.value, 'base64'));
  return { ok, reason: ok ? 'verified' : 'signature mismatch' };
}

export function loadTrustedKeys(keyDir: string): Record<string, string> {
  const keys: Record<string, string> = {};
  if (!fs.existsSync(keyDir)) {
    return keys;
  }
  for (const entry of fs.readdirSync(keyDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.pub.pem')) {
      continue;
    }
    const keyId = entry.name.replace(/\.pub\.pem$/, '');
    keys[keyId] = fs.readFileSync(path.join(keyDir, entry.name), 'utf8');
  }
  return keys;
}

export function saveAttestation(filePath: string, attestation: Attestation): void {
  writeJson(filePath, attestation);
}
