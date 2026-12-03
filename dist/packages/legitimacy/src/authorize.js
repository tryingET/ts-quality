"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildChangeBundle = buildChangeBundle;
exports.authorizeChange = authorizeChange;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const index_1 = require("../../evidence-model/src/index");
function buildChangeBundle(rootDir, run, agentId, action) {
    const fileDigests = {};
    for (const filePath of run.changedFiles) {
        const absolute = path_1.default.join(rootDir, filePath);
        fileDigests[filePath] = fs_1.default.existsSync(absolute)
            ? (0, index_1.fileDigest)(absolute)
            : 'sha256:missing';
    }
    return {
        version: '1',
        kind: 'change-bundle',
        action,
        agentId,
        runId: run.runId,
        createdAt: new Date().toISOString(),
        changedFiles: run.changedFiles.map((item) => (0, index_1.normalizePath)(item)),
        fileDigests,
        runDigest: (0, index_1.digestObject)(run)
    };
}
function grantMatches(grant, action, changedFiles) {
    if (!grant.actions.includes(action)) {
        return false;
    }
    if (changedFiles.length === 0) {
        return false;
    }
    if (!changedFiles.every((filePath) => (0, index_1.matchesAny)(grant.paths, filePath))) {
        return false;
    }
    if (grant.denyPaths && changedFiles.some((filePath) => (0, index_1.matchesAny)(grant.denyPaths ?? [], filePath))) {
        return false;
    }
    return true;
}
function collectApprovalRequirements(constitution, changedFiles) {
    return constitution
        .filter((rule) => rule.kind === 'approval' && changedFiles.some((filePath) => (0, index_1.matchesAny)(rule.paths, filePath)))
        .flatMap((rule) => rule.roles);
}
function validOverride(overrides, targetId, changedFiles, agents) {
    return overrides.find((override) => {
        if (override.targetId !== targetId) {
            return false;
        }
        const agent = agents.find((candidate) => candidate.id === override.by && candidate.kind === 'human');
        if (!agent) {
            return false;
        }
        if (override.role && !agent.roles.includes(override.role)) {
            return false;
        }
        return agent.grants.some((grant) => grantMatches(grant, 'override', changedFiles));
    });
}
function authorizeChange(agentId, action, bundle, run, agents, constitution, attestations, overrides) {
    const agent = agents.find((item) => item.id === agentId);
    if (!agent) {
        return {
            id: `${bundle.runId}:${agentId}:${action}`,
            agentId,
            action,
            outcome: 'deny',
            reasons: [`Unknown agent ${agentId}`],
            scope: bundle.changedFiles,
            missingProof: [],
            requiredApprovers: [],
            consideredAttestations: []
        };
    }
    if (bundle.changedFiles.length === 0) {
        return {
            id: `${bundle.runId}:${agentId}:${action}`,
            agentId,
            action,
            outcome: 'deny',
            reasons: ['No changed files were bound to this authorization request. Re-run check with explicit changes.'],
            scope: bundle.changedFiles,
            missingProof: [],
            requiredApprovers: [],
            consideredAttestations: attestations.map((item) => item.issuer)
        };
    }
    const matchingGrants = agent.grants.filter((grant) => grantMatches(grant, action, bundle.changedFiles));
    if (matchingGrants.length === 0) {
        return {
            id: `${bundle.runId}:${agentId}:${action}`,
            agentId,
            action,
            outcome: 'deny',
            reasons: ['No authority grant covers the requested action and scope.'],
            scope: bundle.changedFiles,
            missingProof: [],
            requiredApprovers: [],
            consideredAttestations: attestations.map((item) => item.issuer)
        };
    }
    const grant = matchingGrants[0];
    if (!grant) {
        return {
            id: `${bundle.runId}:${agentId}:${action}`,
            agentId,
            action,
            outcome: 'deny',
            reasons: ['No matching grant remained after evaluation.'],
            scope: bundle.changedFiles,
            missingProof: [],
            requiredApprovers: [],
            consideredAttestations: attestations.map((item) => item.issuer)
        };
    }
    const requiredAttestations = new Set(grant.requireAttestations ?? []);
    const attestationClaims = new Set(attestations.flatMap((item) => item.claims));
    const missingProof = [...requiredAttestations].filter((claim) => !attestationClaims.has(claim));
    const requiredApprovers = collectApprovalRequirements(constitution, bundle.changedFiles);
    const override = validOverride(overrides, `${bundle.runId}:${agentId}:${action}`, bundle.changedFiles, agents);
    if (override) {
        return {
            id: `${bundle.runId}:${agentId}:${action}`,
            agentId,
            action,
            outcome: 'approve',
            reasons: [`Override by ${override.by}: ${override.rationale}`],
            scope: bundle.changedFiles,
            missingProof: [],
            requiredApprovers: [],
            consideredAttestations: attestations.map((item) => item.issuer),
            overrideUsed: override.by
        };
    }
    if (run.governance.some((finding) => finding.level === 'error')) {
        return {
            id: `${bundle.runId}:${agentId}:${action}`,
            agentId,
            action,
            outcome: 'deny',
            reasons: ['Governance violations block authorization until resolved or explicitly overridden.'],
            scope: bundle.changedFiles,
            missingProof,
            requiredApprovers,
            consideredAttestations: attestations.map((item) => item.issuer)
        };
    }
    if (typeof grant.minMergeConfidence === 'number' && run.verdict.mergeConfidence < grant.minMergeConfidence) {
        return {
            id: `${bundle.runId}:${agentId}:${action}`,
            agentId,
            action,
            outcome: agent.kind === 'human' ? 'request-more-proof' : 'require-human-approver',
            reasons: [`Merge confidence ${run.verdict.mergeConfidence} is below grant minimum ${grant.minMergeConfidence}.`],
            scope: bundle.changedFiles,
            missingProof,
            requiredApprovers,
            consideredAttestations: attestations.map((item) => item.issuer)
        };
    }
    if (missingProof.length > 0) {
        return {
            id: `${bundle.runId}:${agentId}:${action}`,
            agentId,
            action,
            outcome: 'request-more-proof',
            reasons: ['Required attestations are missing for this action.'],
            scope: bundle.changedFiles,
            missingProof,
            requiredApprovers,
            consideredAttestations: attestations.map((item) => item.issuer)
        };
    }
    if ((grant.requireHumanReview || (agent.kind !== 'human' && requiredApprovers.length > 0)) && agent.kind !== 'human') {
        return {
            id: `${bundle.runId}:${agentId}:${action}`,
            agentId,
            action,
            outcome: 'require-human-approver',
            reasons: ['This scope requires a human approver with standing.'],
            scope: bundle.changedFiles,
            missingProof: [],
            requiredApprovers,
            consideredAttestations: attestations.map((item) => item.issuer)
        };
    }
    return {
        id: `${bundle.runId}:${agentId}:${action}`,
        agentId,
        action,
        outcome: 'approve',
        reasons: ['Grant scope, confidence floor, and attestation burden were satisfied.'],
        scope: bundle.changedFiles,
        missingProof: [],
        requiredApprovers,
        consideredAttestations: attestations.map((item) => item.issuer)
    };
}
//# sourceMappingURL=authorize.js.map