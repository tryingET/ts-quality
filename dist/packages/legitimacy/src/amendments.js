"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateAmendment = evaluateAmendment;
exports.applyAmendment = applyAmendment;
function uniqueApprovalsForTarget(approvals, approvers, targetId) {
    const unique = new Map();
    for (const approval of approvals) {
        if (approval.targetId !== targetId || !approvers.has(approval.by) || unique.has(approval.by)) {
            continue;
        }
        unique.set(approval.by, approval);
    }
    return [...unique.values()];
}
const VALID_AMENDMENT_ACTIONS = new Set(['add', 'remove', 'replace']);
const SENSITIVE_AMENDMENT_RULE_KINDS = new Set(['boundary', 'rollback', 'risk']);
function isAmendmentChangeAction(action) {
    return typeof action === 'string' && VALID_AMENDMENT_ACTIONS.has(action);
}
function buildAmendmentProposalContext(proposal, constitution) {
    const constitutionById = new Map(constitution.map((rule) => [rule.id, rule]));
    const changes = proposal.changes.map((change) => {
        const current = constitutionById.get(change.ruleId);
        const currentRuleKind = current?.kind;
        const proposedRuleKind = change.rule?.kind;
        const sensitivity = SENSITIVE_AMENDMENT_RULE_KINDS.has(proposedRuleKind ?? currentRuleKind ?? 'approval') ? 'sensitive' : 'standard';
        return {
            action: String(change.action),
            ruleId: change.ruleId,
            currentRuleKind,
            proposedRuleKind,
            sensitivity
        };
    });
    const sensitiveRuleIds = [...new Set(changes.filter((change) => change.sensitivity === 'sensitive').map((change) => change.ruleId))];
    return {
        title: proposal.title,
        rationale: proposal.rationale,
        evidence: [...proposal.evidence],
        changes,
        approvalBurdenBasis: sensitiveRuleIds.length > 0 ? 'sensitive-rule-change' : 'standard-rule-change',
        sensitiveRuleIds
    };
}
function validateAmendmentChanges(proposal, constitution) {
    const reasons = [];
    const activeRuleIds = new Set(constitution.map((rule) => rule.id));
    for (const change of proposal.changes) {
        const action = change.action;
        if (!isAmendmentChangeAction(action)) {
            reasons.push(`Amendment change ${change.ruleId} has invalid action ${String(action)}. Valid actions: add, remove, replace.`);
            continue;
        }
        if (action === 'add') {
            if (!change.rule) {
                reasons.push(`Amendment add ${change.ruleId} must include a replacement rule.`);
                continue;
            }
            if (change.rule.id !== change.ruleId) {
                reasons.push(`Amendment add ${change.ruleId} must keep change.rule.id aligned with change.ruleId.`);
                continue;
            }
            if (activeRuleIds.has(change.rule.id)) {
                reasons.push(`Amendment add ${change.rule.id} would create a duplicate constitution rule id.`);
                continue;
            }
            activeRuleIds.add(change.rule.id);
            continue;
        }
        if (action === 'remove') {
            if (!activeRuleIds.has(change.ruleId)) {
                reasons.push(`Amendment remove ${change.ruleId} targets no existing constitution rule.`);
                continue;
            }
            activeRuleIds.delete(change.ruleId);
            continue;
        }
        if (!change.rule) {
            reasons.push(`Amendment replace ${change.ruleId} must include a replacement rule.`);
            continue;
        }
        if (!activeRuleIds.has(change.ruleId)) {
            reasons.push(`Amendment replace ${change.ruleId} targets no existing constitution rule.`);
            continue;
        }
        if (change.rule.id !== change.ruleId) {
            reasons.push(`Amendment replace ${change.ruleId} may not rename the constitution rule id.`);
            continue;
        }
    }
    return reasons;
}
function evaluateAmendment(proposal, constitution, agents) {
    const maintainers = new Set(agents.filter((agent) => agent.kind === 'human' && (agent.roles.includes('maintainer') || agent.roles.includes('admin'))).map((agent) => agent.id));
    const acceptedApprovals = uniqueApprovalsForTarget(proposal.approvals, maintainers, proposal.id);
    const changeValidationErrors = validateAmendmentChanges(proposal, constitution);
    const proposalContext = buildAmendmentProposalContext(proposal, constitution);
    const requiredApprovals = proposalContext.sensitiveRuleIds.length > 0 ? 2 : 1;
    if (changeValidationErrors.length > 0) {
        return {
            proposalId: proposal.id,
            outcome: 'denied',
            reasons: changeValidationErrors,
            approvalsAccepted: acceptedApprovals.map((item) => item.by),
            requiredApprovals,
            proposalContext
        };
    }
    if (acceptedApprovals.length < requiredApprovals) {
        return {
            proposalId: proposal.id,
            outcome: 'needs-approvals',
            reasons: [`Need ${requiredApprovals} maintainer approval(s) but only ${acceptedApprovals.length} unique targeted approval(s) were supplied.`],
            approvalsAccepted: acceptedApprovals.map((item) => item.by),
            requiredApprovals,
            proposalContext
        };
    }
    if (proposal.evidence.length === 0) {
        return {
            proposalId: proposal.id,
            outcome: 'denied',
            reasons: ['Amendments require explicit migration or validation evidence.'],
            approvalsAccepted: acceptedApprovals.map((item) => item.by),
            requiredApprovals,
            proposalContext
        };
    }
    return {
        proposalId: proposal.id,
        outcome: 'approved',
        reasons: ['Approvals and supporting evidence satisfy amendment requirements.'],
        approvalsAccepted: acceptedApprovals.map((item) => item.by),
        requiredApprovals,
        proposalContext
    };
}
function applyAmendment(proposal, constitution) {
    const changeValidationErrors = validateAmendmentChanges(proposal, constitution);
    if (changeValidationErrors.length > 0) {
        throw new Error(changeValidationErrors[0]);
    }
    let current = [...constitution];
    for (const change of proposal.changes) {
        if (change.action === 'remove') {
            current = current.filter((rule) => rule.id !== change.ruleId);
        }
        else if (change.action === 'add' && change.rule) {
            current.push(change.rule);
        }
        else if (change.action === 'replace' && change.rule) {
            const replacement = change.rule;
            current = current.map((rule) => (rule.id === change.ruleId ? replacement : rule));
        }
    }
    return current;
}
//# sourceMappingURL=amendments.js.map