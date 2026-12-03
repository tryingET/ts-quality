import { type Agent, type AmendmentDecision, type AmendmentProposal, type ConstitutionRule } from '../../evidence-model/src/index';
export declare function evaluateAmendment(proposal: AmendmentProposal, constitution: ConstitutionRule[], agents: Agent[]): AmendmentDecision;
export declare function applyAmendment(proposal: AmendmentProposal, constitution: ConstitutionRule[]): ConstitutionRule[];
