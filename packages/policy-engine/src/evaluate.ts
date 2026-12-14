import {
  type BehaviorClaim,
  type ComplexityEvidence,
  type ExecutionReceipt,
  type GovernanceFinding,
  type MutationResult,
  type PolicyFinding,
  type TrendDelta,
  type RunArtifact,
  type Verdict,
  type Waiver,
  clamp,
  isFindingWaived,
  summarizeMutationScore
} from '../../evidence-model/src/index';
import { invariantModeSummary, isRiskyInvariantClaim, riskyInvariantReasonLines } from './invariant-evidence';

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
export function isDeletionOrMetadataOnly({ changedFiles, changedRegions }: Pick<PolicyInput, 'changedFiles' | 'changedRegions'>): boolean {
  if (!changedFiles?.length || !changedRegions?.length) {
    return false;
  }
  if (!changedRegions.every((region) => region.kind === 'deletion' || region.kind === 'metadata')) {
    return false;
  }
  const regionFiles = new Set(changedRegions.map((region) => region.filePath));
  return changedFiles.every((file) => regionFiles.has(file));
}

export function defaultPolicy(): PolicyConfig {
  return {
    maxChangedCrap: 30,
    minMutationScore: 0.8,
    minMergeConfidence: 70
  };
}

function finding(id: string, code: string, level: PolicyFinding['level'], message: string, scope: string[], evidence: string[], ruleId?: string): PolicyFinding {
  const result: PolicyFinding = { id, code, level, message, scope, evidence };
  if (ruleId) {
    result.ruleId = ruleId;
  }
  return result;
}

function isLexicallySupportedInvariantClaim(claim: BehaviorClaim): boolean {
  return claim.status === 'lexically-supported';
}

export function evaluatePolicy(input: PolicyInput): { verdict: Verdict; trend?: TrendDelta } {
  let mergeConfidence = 100;
  const findings: PolicyFinding[] = [];
  const reasons: string[] = [];
  const warnings: string[] = [];
  const blockedBy: string[] = [];
  const penalties: NonNullable<Verdict['confidenceBreakdown']>['penalties'] = [];
  const credits: NonNullable<Verdict['confidenceBreakdown']>['credits'] = [];
  function applyPenalty(id: string, label: string, amount: number, details: string[]): void {
    const bounded = Math.max(0, Math.round(amount));
    if (bounded === 0) {
      return;
    }
    mergeConfidence -= bounded;
    penalties.push({ id, label, amount: bounded, details });
  }
  function applyCredit(id: string, label: string, amount: number, details: string[]): void {
    const bounded = Math.max(0, Math.round(amount));
    if (bounded === 0) {
      return;
    }
    mergeConfidence += bounded;
    credits.push({ id, label, amount: bounded, details });
  }

  const maxChangedCrap = input.changedComplexity.reduce((max, item) => Math.max(max, item.crap), 0);
  const hotspot = input.changedComplexity.sort((left, right) => right.crap - left.crap)[0];
  if (maxChangedCrap > input.policy.maxChangedCrap) {
    const delta = Math.ceil((maxChangedCrap - input.policy.maxChangedCrap) * 1.2);
    applyPenalty('crap', 'CRAP hotspot penalty', Math.min(delta, 25), [`${hotspot?.symbol ?? 'unknown'} CRAP=${maxChangedCrap.toFixed(2)}`, `budget=${input.policy.maxChangedCrap}`]);
    const hotspotCoverage = hotspot?.coverageStatus && hotspot.coverageStatus !== 'measured' ? ` (coverage unknown: ${hotspot.coverageStatus})` : '';
    findings.push(finding('policy:crap', 'changed-crap-budget', 'error', `Changed code exceeds CRAP budget ${input.policy.maxChangedCrap}`, hotspot ? [hotspot.filePath] : [], hotspot ? [`${hotspot.symbol} CRAP=${hotspot.crap}${hotspotCoverage}`] : []));
    reasons.push(`CRAP hotspot ${hotspot?.symbol ?? 'unknown'} is ${maxChangedCrap.toFixed(2)} in changed code.`);
  }

  const unknownCoverage = input.changedComplexity.filter((item) => item.coverageStatus !== undefined && item.coverageStatus !== 'measured');
  if (unknownCoverage.length > 0) {
    const shown = unknownCoverage.slice(0, 5).map((item) => `${item.coverageStatus}: ${item.symbol} in ${item.filePath}`);
    const listed = unknownCoverage.length > shown.length ? `${shown.join(', ')}, and ${unknownCoverage.length - shown.length} more` : shown.join(', ');
    warnings.push(`Coverage is unknown for ${unknownCoverage.length} changed function(s) (${listed}); CRAP counts them as uncovered.`);
  }

  const mutationSummary = summarizeMutationScore(input.mutations);
  const mutationEvidence = mutationSummary.measured
    ? 'measured'
    : input.mutations.length === 0 && isDeletionOrMetadataOnly(input) ? 'not-applicable' : 'missing';
  if (mutationEvidence === 'missing') {
    applyPenalty('mutation-missing', 'Missing mutation pressure penalty', 25, ['No killed or surviving mutants were measured.']);
    findings.push(finding(
      'policy:mutation-missing',
      'mutation-evidence-missing',
      'error',
      'Mutation pressure is missing for the evaluated scope',
      input.changedComplexity.map((item) => item.filePath),
      ['No killed or surviving mutants were measured for the evaluated scope.']
    ));
    reasons.push('Mutation pressure is missing for the evaluated scope, so merge confidence cannot be trusted yet.');
  } else if (mutationEvidence === 'measured' && mutationSummary.score < input.policy.minMutationScore) {
    const penalty = Math.ceil((input.policy.minMutationScore - mutationSummary.score) * 40);
    applyPenalty('mutation-score', 'Mutation score penalty', penalty, [`score=${mutationSummary.score.toFixed(2)}`, `budget=${input.policy.minMutationScore.toFixed(2)}`, `killed=${mutationSummary.killed}`, `survived=${mutationSummary.survived}`]);
    findings.push(finding('policy:mutation-score', 'mutation-score-budget', 'error', `Mutation score ${mutationSummary.score.toFixed(2)} is below budget ${input.policy.minMutationScore.toFixed(2)}`, input.mutations.map((item) => item.filePath), [`Killed ${mutationSummary.killed}, survived ${mutationSummary.survived}`]));
    reasons.push(`Mutation score is ${Math.round(mutationSummary.score * 100)}/100 with ${mutationSummary.survived} surviving mutants.`);
  }

  if (input.mutationBaseline && input.mutationBaseline.status !== 'pass') {
    applyPenalty('mutation-baseline', 'Mutation baseline penalty', 30, [`status=${input.mutationBaseline.status}`, `exitCode=${input.mutationBaseline.exitCode ?? 'none'}`]);
    findings.push(finding(
      'policy:mutation-baseline',
      'mutation-baseline',
      'error',
      'Mutation baseline test command did not pass',
      input.changedComplexity.map((item) => item.filePath),
      [
        `status=${input.mutationBaseline.status}`,
        `exitCode=${input.mutationBaseline.exitCode ?? 'none'}`,
        input.mutationBaseline.details || 'no output'
      ]
    ));
    reasons.push('Mutation baseline test command failed before mutant execution, so mutation evidence is not trustworthy yet.');
  }

  const erroredMutations = input.mutations.filter((result) => result.status === 'error' || result.status === 'invalid');
  if (erroredMutations.length > 0) {
    applyPenalty('mutation-execution-errors', 'Mutation execution errors penalty', Math.min(8 * erroredMutations.length, 20), erroredMutations.map((item) => `${item.filePath}:${item.siteId}`));
    for (const mutation of erroredMutations) {
      findings.push(finding(`policy:mutation-error:${mutation.siteId}`, 'mutation-execution', 'error', `Mutation execution failed for ${mutation.filePath}`, [mutation.filePath], [mutation.details ?? mutation.siteId]));
    }
    reasons.push(`${erroredMutations.length} mutation site(s) could not be trusted due to invalid or errored execution.`);
  }

  const survivingMutants = input.mutations.filter((result) => result.status === 'survived');
  if (survivingMutants.length > 0) {
    applyPenalty('surviving-mutants', 'Surviving mutants penalty', Math.min(12 * survivingMutants.length, 24), survivingMutants.map((item) => `${item.filePath}:${item.span?.startLine ?? 'unknown'} ${item.operator ?? item.siteId}`));
    for (const mutant of survivingMutants) {
      findings.push(finding(`policy:surviving:${mutant.siteId}`, 'surviving-mutant', 'error', `Surviving mutant in ${mutant.filePath}`, [mutant.filePath], [mutant.details ?? mutant.siteId]));
    }
    reasons.push(`${survivingMutants.length} surviving mutant(s) remain in changed or covered logic.`);
  }

  const lexicallySupportedClaims = input.behaviorClaims.filter(isLexicallySupportedInvariantClaim);
  if (lexicallySupportedClaims.length > 0) {
    applyPenalty('lexical-invariants', 'Lexical invariant penalty', Math.min(3 * lexicallySupportedClaims.length, 9), lexicallySupportedClaims.map((item) => item.invariantId));
    for (const claim of lexicallySupportedClaims) {
      const modeSummary = invariantModeSummary(claim);
      findings.push(finding(
        `policy:invariant:lexical:${claim.invariantId}`,
        'invariant-lexical-support',
        'warn',
        `Invariant ${claim.invariantId} is lexically-supported`,
        [claim.invariantId],
        [
          ...claim.evidence,
          ...(modeSummary ? [modeSummary] : [])
        ]
      ));
    }
    warnings.push(`${lexicallySupportedClaims.length} invariant(s) are only lexically-supported and do not yet carry execution-backed witnesses.`);
  }

  const riskyClaims = input.behaviorClaims.filter(isRiskyInvariantClaim);
  if (riskyClaims.length > 0) {
    applyPenalty('risky-invariants', 'Risky invariant/residual pressure penalty', Math.min(10 * riskyClaims.length, 20), riskyClaims.map((item) => `${item.invariantId}:${item.status}`));
    for (const claim of riskyClaims) {
      const modeSummary = invariantModeSummary(claim);
      findings.push(finding(
        `policy:invariant:${claim.invariantId}`,
        'invariant-risk',
        claim.status === 'at-risk' ? 'error' : 'warn',
        `Invariant ${claim.invariantId} is ${claim.status}`,
        [claim.invariantId],
        [
          ...claim.evidence,
          ...(modeSummary ? [modeSummary] : []),
          ...claim.obligations.map((item) => item.description)
        ]
      ));
    }
    reasons.push(...riskyInvariantReasonLines(riskyClaims));
  }

  for (const governanceFinding of input.governance) {
    applyPenalty('governance', 'Governance penalty', governanceFinding.level === 'error' ? 20 : 8, [governanceFinding.message]);
    findings.push(finding(`policy:governance:${governanceFinding.id}`, 'governance', governanceFinding.level, governanceFinding.message, governanceFinding.scope, governanceFinding.evidence, governanceFinding.ruleId));
    reasons.push(governanceFinding.message);
  }

  for (const item of findings) {
    const waiver = isFindingWaived(item, input.waivers, input.nowIso);
    if (waiver) {
      item.waived = true;
      item.waiverId = waiver.id;
      warnings.push(`Applied waiver ${waiver.id} to ${item.code}`);
      applyCredit(`waiver:${waiver.id}`, 'Waiver credit', item.level === 'error' ? 10 : 4, [`${waiver.id} -> ${item.code}`]);
    }
  }

  mergeConfidence = clamp(Math.round(mergeConfidence), 0, 100);
  if (mergeConfidence < input.policy.minMergeConfidence) {
    blockedBy.push(`Merge confidence ${mergeConfidence} below minimum ${input.policy.minMergeConfidence}`);
  }
  for (const item of findings.filter((entry) => entry.level === 'error' && !entry.waived)) {
    blockedBy.push(item.message);
  }

  const bestNextAction = input.mutationBaseline && input.mutationBaseline.status !== 'pass'
    ? 'Fix the baseline test command so it passes before trusting mutation evidence.'
    : mutationEvidence === 'missing'
      ? 'Add executable tests or broaden measurable mutation scope so changed code produces explicit mutation pressure.'
      : survivingMutants.length > 0
        ? `Add or tighten an assertion covering ${survivingMutants[0]?.filePath} around the surviving mutant.`
        : riskyClaims[0]?.obligations[0]?.description
          ?? (lexicallySupportedClaims[0]
            ? `Add execution-backed invariant witnesses or explicit runtime mapping for ${lexicallySupportedClaims[0].invariantId} so support can graduate beyond deterministic lexical alignment.`
            : (hotspot ? `Refactor or cover ${hotspot.symbol} in ${hotspot.filePath}.` : undefined));

  const outcome: Verdict['outcome'] = blockedBy.length > 0 ? 'fail' : warnings.length > 0 || mergeConfidence < 85 ? 'warn' : 'pass';
  const verdict: Verdict = {
    mutationEvidence,
    mergeConfidence,
    outcome,
    reasons,
    warnings,
    blockedBy,
    confidenceBreakdown: {
      base: 100,
      penalties,
      credits,
      final: mergeConfidence
    },
    findings
  };
  if (bestNextAction) {
    verdict.bestNextAction = bestNextAction;
  }

  const result: { verdict: Verdict; trend?: TrendDelta } = { verdict };
  if (input.previousRun) {
    result.trend = {
      previousRunId: input.previousRun.runId,
      mergeConfidenceDelta: verdict.mergeConfidence - input.previousRun.verdict.mergeConfidence,
      survivingMutantDelta: survivingMutants.length - input.previousRun.mutations.filter((item) => item.status === 'survived').length,
      hotspotDelta: maxChangedCrap - input.previousRun.complexity.reduce((max, item) => Math.max(max, item.crap), 0)
    };
  }

  return result;
}
