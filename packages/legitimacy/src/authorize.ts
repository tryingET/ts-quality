import fs from 'fs';
import path from 'path';
import {
  type Agent,
  type Attestation,
  type AuthorizationDecision,
  type AuthorityGrant,
  type ConstitutionRule,
  type OverrideRecord,
  type RunArtifact,
  digestObject,
  fileDigest,
  matchesAny,
  normalizePath
} from '../../evidence-model/src/index';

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

export function buildChangeBundle(rootDir: string, run: RunArtifact, agentId: string, action: string): ChangeBundle {
  const fileDigests: Record<string, string> = {};
  for (const filePath of run.changedFiles) {
    const absolute = path.join(rootDir, filePath);
    fileDigests[filePath] = fs.existsSync(absolute)
      ? fileDigest(absolute)
      : 'sha256:missing';
  }
  return {
    version: '1',
    kind: 'change-bundle',
    action,
    agentId,
    runId: run.runId,
    createdAt: new Date().toISOString(),
    changedFiles: run.changedFiles.map((item) => normalizePath(item)),
    fileDigests,
    runDigest: digestObject(run)
  };
}

function grantMatches(grant: AuthorityGrant, action: string, changedFiles: string[]): boolean {
  if (!grant.actions.includes(action)) {
    return false;
  }
  if (changedFiles.length === 0) {
    return false;
  }
  if (!changedFiles.every((filePath) => matchesAny(grant.paths, filePath))) {
    return false;
  }
  if (grant.denyPaths && changedFiles.some((filePath) => matchesAny(grant.denyPaths ?? [], filePath))) {
    return false;
  }
  return true;
}

function collectApprovalRequirements(constitution: ConstitutionRule[], changedFiles: string[]): string[] {
  return constitution
    .filter((rule): rule is Extract<ConstitutionRule, { kind: 'approval' }> => rule.kind === 'approval' && changedFiles.some((filePath) => matchesAny(rule.paths, filePath)))
    .flatMap((rule) => rule.roles);
}

function validOverride(overrides: OverrideRecord[], targetId: string, changedFiles: string[], agents: Agent[]): OverrideRecord | undefined {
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

export function authorizeChange(agentId: string, action: string, bundle: ChangeBundle, run: RunArtifact, agents: Agent[], constitution: ConstitutionRule[], attestations: Attestation[], overrides: OverrideRecord[]): AuthorizationDecision {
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
  const requiredAttestations = new Set<string>(grant.requireAttestations ?? []);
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
