"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildChangeBundle = exports.authorizeChange = exports.evaluateAmendment = exports.applyAmendment = void 0;
exports.parseAttestationRecord = parseAttestationRecord;
exports.generateKeyPair = generateKeyPair;
exports.runScopedArtifactReference = runScopedArtifactReference;
exports.validateRenderableAttestationContract = validateRenderableAttestationContract;
exports.signCanonicalAttestation = signCanonicalAttestation;
exports.signAttestation = signAttestation;
exports.verifyAttestation = verifyAttestation;
exports.loadTrustedKeys = loadTrustedKeys;
exports.saveAttestation = saveAttestation;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const crypto_1 = __importDefault(require("crypto"));
const index_1 = require("../../evidence-model/src/index");
var amendments_1 = require("./amendments");
Object.defineProperty(exports, "applyAmendment", { enumerable: true, get: function () { return amendments_1.applyAmendment; } });
Object.defineProperty(exports, "evaluateAmendment", { enumerable: true, get: function () { return amendments_1.evaluateAmendment; } });
var authorize_1 = require("./authorize");
Object.defineProperty(exports, "authorizeChange", { enumerable: true, get: function () { return authorize_1.authorizeChange; } });
Object.defineProperty(exports, "buildChangeBundle", { enumerable: true, get: function () { return authorize_1.buildChangeBundle; } });
function canonicalBytes(value) {
    return Buffer.from((0, index_1.stableStringify)(value), 'utf8');
}
function isStringArray(value) {
    return Array.isArray(value) && value.every((item) => typeof item === 'string');
}
function parseAttestationRecord(value) {
    if (!value || typeof value !== 'object') {
        return { ok: false, reason: 'invalid attestation shape: expected object' };
    }
    const candidate = value;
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
    const signatureRecord = signature;
    if (signatureRecord['algorithm'] !== 'ed25519' || typeof signatureRecord['keyId'] !== 'string' || typeof signatureRecord['value'] !== 'string') {
        return { ok: false, reason: 'invalid attestation shape: malformed signature' };
    }
    if (payload !== undefined && (typeof payload !== 'object' || payload === null || Array.isArray(payload))) {
        return { ok: false, reason: 'invalid attestation shape: payload must be an object when present' };
    }
    return { ok: true, attestation: candidate };
}
function generateKeyPair() {
    const pair = crypto_1.default.generateKeyPairSync('ed25519');
    return {
        publicKeyPem: pair.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
        privateKeyPem: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    };
}
function runScopedArtifactReference(subjectFile) {
    const match = /^\.ts-quality\/runs\/([^/]+)\/(.+)$/.exec((0, index_1.normalizePath)(subjectFile));
    if (!match || !match[2]) {
        return undefined;
    }
    return {
        runId: match[1] ?? '',
        artifactName: match[2] ?? ''
    };
}
function validateRenderableAttestationContract(attestation, options) {
    const context = {};
    const payload = attestation.payload ?? {};
    const issuerIssue = (0, index_1.validateAttestationMetadata)(attestation.issuer, 'attestation issuer', { trimEmpty: true });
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
    let subjectIssue;
    let normalizedSubject;
    if (hasSubjectFile && rawSubjectFile !== undefined && typeof rawSubjectFile !== 'string') {
        subjectIssue = 'attestation payload subjectFile must be a string';
    }
    else if (typeof rawSubjectFile === 'string') {
        if (rawSubjectFile.trim().length === 0) {
            subjectIssue = 'subject file missing from attestation payload';
        }
        else if (path_1.default.isAbsolute(rawSubjectFile)) {
            subjectIssue = 'subject file must be repo-relative';
        }
        else {
            const subjectFileIssue = (0, index_1.validateAttestationMetadata)(rawSubjectFile, 'attestation payload subjectFile', { trimEmpty: true });
            if (subjectFileIssue) {
                subjectIssue = subjectFileIssue;
            }
            else {
                normalizedSubject = (0, index_1.normalizePath)(rawSubjectFile);
                context.subjectFile = normalizedSubject;
            }
        }
    }
    else if (requireSubjectFile) {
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
        }
        else if (typeof rawRunId === 'string') {
            const runIdIssue = (0, index_1.validateAttestationMetadata)(rawRunId, 'attestation payload runId', { trimEmpty: true });
            if (runIdIssue) {
                subjectIssue = runIdIssue;
            }
            else if (!scopedSubject) {
                subjectIssue = 'attestation payload runId requires a run-scoped subject path';
            }
            else if (rawRunId !== scopedSubject.runId) {
                subjectIssue = 'attestation payload runId does not match subject path';
            }
        }
    }
    if (!subjectIssue) {
        if (hasArtifactName && rawArtifactName !== undefined && typeof rawArtifactName !== 'string') {
            subjectIssue = 'attestation payload artifactName must be a string';
        }
        else if (typeof rawArtifactName === 'string') {
            const artifactNameIssue = (0, index_1.validateAttestationMetadata)(rawArtifactName, 'attestation payload artifactName', { trimEmpty: true });
            if (artifactNameIssue) {
                subjectIssue = artifactNameIssue;
            }
            else if (!scopedSubject) {
                subjectIssue = 'attestation payload artifactName requires a run-scoped subject path';
            }
            else if (rawArtifactName !== scopedSubject.artifactName) {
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
function signCanonicalAttestation(unsigned, privateKeyPem) {
    const payload = {
        ...unsigned,
        signature: {
            ...unsigned.signature,
            value: ''
        }
    };
    const signature = crypto_1.default.sign(null, canonicalBytes(payload), privateKeyPem);
    return {
        ...payload,
        signature: {
            ...payload.signature,
            value: signature.toString('base64')
        }
    };
}
function signAttestation(subject) {
    const payload = subject.payload ?? {};
    const renderableContract = validateRenderableAttestationContract({ issuer: subject.issuer, payload }, {
        requireSubjectFile: Object.prototype.hasOwnProperty.call(payload, 'subjectFile') || Object.prototype.hasOwnProperty.call(payload, 'runId') || Object.prototype.hasOwnProperty.call(payload, 'artifactName')
    });
    if (!renderableContract.ok) {
        throw new Error(renderableContract.reason);
    }
    const unsigned = {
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
function verifyAttestation(attestation, trustedKeys) {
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
    const ok = crypto_1.default.verify(null, canonicalBytes(payload), publicKeyPem, Buffer.from(verifiedAttestation.signature.value, 'base64'));
    return { ok, reason: ok ? 'verified' : 'signature mismatch' };
}
function loadTrustedKeys(keyDir) {
    const keys = {};
    if (!fs_1.default.existsSync(keyDir)) {
        return keys;
    }
    for (const entry of fs_1.default.readdirSync(keyDir, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.pub.pem')) {
            continue;
        }
        const keyId = entry.name.replace(/\.pub\.pem$/, '');
        keys[keyId] = fs_1.default.readFileSync(path_1.default.join(keyDir, entry.name), 'utf8');
    }
    return keys;
}
function saveAttestation(filePath, attestation) {
    (0, index_1.writeJson)(filePath, attestation);
}
//# sourceMappingURL=index.js.map