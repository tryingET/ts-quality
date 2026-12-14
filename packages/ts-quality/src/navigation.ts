import { type RunArtifact, normalizePath } from '../../evidence-model/src/index';
import { MUTATION_NOT_APPLICABLE } from '../../policy-engine/src/index';
import type { GitContext } from './navigation-git';
import type { InterventionLineage } from './navigation-lineage';

export type { GitContext, GitFileFacts } from './navigation-git';
export { collectGitContext } from './navigation-git';
export type { InterventionLineage, LineageContextChange, LineageSite } from './navigation-lineage';
export { compareInterventionLineage } from './navigation-lineage';

/**
 * Derived, read-only navigation over one run: a versioned blocking summary and action queue, optional
 * intervention lineage against an earlier run, and optional Git facts. It never changes the run, the protected
 * nextEvidenceAction.primaryAction, or any decision; experiments are inert argv suggestions.
 */

export type NavigationClass =
  | 'evidence-invalidity'
  | 'governance-veto'
  | 'legitimacy-denial'
  | 'behavioral-counterexample'
  | 'coverage-witness-insufficiency'
  | 'policy-burden'
  | 'context-suggestion';

const CLASS_RANK: Record<NavigationClass, number> = {
  'evidence-invalidity': 1,
  'governance-veto': 2,
  'legitimacy-denial': 3,
  'behavioral-counterexample': 4,
  'coverage-witness-insufficiency': 5,
  'policy-burden': 6,
  'context-suggestion': 7
};

type Severity = 'blocking' | 'warning' | 'info';

const SEVERITY_RANK: Record<Severity, number> = { blocking: 1, warning: 2, info: 3 };

export interface NavigationExperiment {
  argv: string[];
  cwd: '.';
  inputs: string[];
  stopCriteria: string;
  executed: false;
}

export interface NavigationItem {
  class: NavigationClass;
  severity: Severity;
  scope: string[];
  identity: string;
  why: string;
  experiment?: NavigationExperiment | undefined;
  orderKey: [number, number, string, string];
}

export interface DriftFact {
  subject: string;
  expected: string;
  actual: string;
}

export interface AuthorizationFact {
  identity: string;
  outcome: string;
  reasons: string[];
}

export interface NavigationProjection {
  version: '1';
  kind: 'ts-quality-navigation';
  runId: string;
  derived: true;
  mutationEvidence?: RunArtifact['verdict']['mutationEvidence'];
  primaryAction: { kind: string; title: string; source: string } | null;
  headline: { class: NavigationClass | 'none'; identity: string; why: string };
  orderingExplanation: string;
  queue: NavigationItem[];
  comparisons: Array<{ type: 'cache-reuse' | 'aggregate-trend' | 'intervention-lineage'; basis: string; claim: string }>;
  lineage?: InterventionLineage | undefined;
  context?: { git: GitContext } | undefined;
}

const ORDERING_EXPLANATION = 'Items sort by class rank, then severity, then scope, then identity (lexical). Class ranks: evidence-invalidity 1, governance-veto 2, legitimacy-denial 3, behavioral-counterexample 4, coverage-witness-insufficiency 5, policy-burden 6, context-suggestion 7. This headline is separate from the protected primaryAction, which is reported unchanged.';

// Verdict finding codes the class builders below cover; any other blocking finding becomes a policy-burden item.
const MAPPED_FINDING_CODES = new Set(['mutation-baseline', 'mutation-evidence-missing', 'governance', 'surviving-mutant', 'mutation-execution', 'invariant-risk']);

type VerdictFinding = RunArtifact['verdict']['findings'][number];

/** Severity follows the verdict: an unwaived error blocks; a waived or warning finding does not. */
function severityFor(findings: Map<string, VerdictFinding>, id: string, fallback: Severity): { severity: Severity; note: string } {
  const finding = findings.get(id);
  if (!finding) {
    return { severity: fallback, note: '' };
  }
  if (finding.waived) {
    return { severity: 'warning', note: ` (waived by ${finding.waiverId ?? 'a waiver'})` };
  }
  return { severity: finding.level === 'error' ? 'blocking' : 'warning', note: '' };
}

function item(input: Omit<NavigationItem, 'orderKey'>): NavigationItem {
  const scope = [...input.scope].sort((left, right) => left.localeCompare(right));
  return { ...input, scope, orderKey: [CLASS_RANK[input.class], SEVERITY_RANK[input.severity], scope.join(','), input.identity] };
}

function compareItems(left: NavigationItem, right: NavigationItem): number {
  for (let index = 0; index < left.orderKey.length; index += 1) {
    const a = left.orderKey[index] as number | string;
    const b = right.orderKey[index] as number | string;
    if (a < b) return -1;
    if (a > b) return 1;
  }
  return 0;
}

function targetSpec(target: NonNullable<RunArtifact['mutationSelection']>['policy']['targets'][number]): string {
  if (target.kind === 'site') return `site:${target.siteId}`;
  if (target.kind === 'file') return `file:${target.filePath}`;
  if (target.kind === 'span') return `span:${target.filePath}:${target.startLine}-${target.endLine}`;
  return `symbol:${target.filePath}#${target.symbol}${target.startLine !== undefined ? `@${target.startLine}-${target.endLine}` : ''}`;
}

/** The same check again under a new run id: same config, changed scope and mutation targets. */
function recheckExperiment(run: RunArtifact, inputs: string[], stopCriteria: string): NavigationExperiment {
  const configPath = run.analysis?.configPath;
  const commaInScope = run.changedFiles.some((file) => file.includes(','));
  const targets = run.mutationSelection?.policy.targets ?? [];
  return {
    argv: [
      'ts-quality', 'check',
      ...(configPath ? ['--config', configPath] : []),
      ...(commaInScope ? [] : ['--changed', run.changedFiles.join(',')]),
      ...(targets.length > 0 ? ['--mutation-targets', targets.map(targetSpec).join(';')] : []),
      '--run-id', '<new-run-id>'
    ],
    cwd: '.',
    inputs,
    stopCriteria: commaInScope ? `${stopCriteria} A changed path contains a comma, so set changeSet.files instead of --changed.` : stopCriteria,
    executed: false
  };
}

function focusedTestsFor(run: RunArtifact, filePath: string): string[] {
  const normalized = normalizePath(filePath);
  return [...new Set(run.behaviorClaims
    .filter((claim) => (claim.evidenceSummary?.impactedFiles ?? []).map((entry) => normalizePath(entry)).includes(normalized))
    .flatMap((claim) => claim.evidenceSummary?.focusedTests ?? []))].sort((left, right) => left.localeCompare(right));
}

function evidenceInvalidity(run: RunArtifact, drift: DriftFact[], findings: Map<string, VerdictFinding>): NavigationItem[] {
  const items = drift.map((entry) => {
    const changedPath = entry.subject.startsWith('changed file ') ? entry.subject.slice('changed file '.length) : undefined;
    return item({
      class: 'evidence-invalidity',
      severity: 'blocking',
      scope: changedPath ? [changedPath] : [],
      identity: `drift:${entry.subject}`,
      why: `${entry.subject} changed since run ${run.runId} (recorded ${entry.expected}, now ${entry.actual}); this run no longer describes the workspace.`,
      experiment: recheckExperiment(run, changedPath ? [changedPath] : [], 'A new run id checks the current bytes; never re-check this run id.')
    });
  });
  if (run.mutationBaseline && run.mutationBaseline.status !== 'pass') {
    const { severity, note } = severityFor(findings, 'policy:mutation-baseline', 'blocking');
    items.push(item({
      class: 'evidence-invalidity',
      severity,
      scope: run.changedFiles,
      identity: 'mutation-baseline',
      why: `The unmutated test command ended ${run.mutationBaseline.status}, so no mutant outcome is evidence${note}.`,
      experiment: recheckExperiment(run, [...run.changedFiles], 'The unmutated test command passes and the new check reports a green baseline.')
    }));
  } else if (run.mutationSelection && !run.mutationSelection.complete) {
    const { counts } = run.mutationSelection;
    items.push(item({
      class: 'evidence-invalidity',
      severity: 'warning',
      scope: run.changedFiles,
      identity: 'mutation-selection-incomplete',
      why: `Mutation evidence is incomplete: ${counts.selected} selected, ${counts.executed} executed, ${counts.cached} cached, ${counts.unobserved} not executed; selected sites without a verdict are unknown, not clean.`
    }));
  }
  return items;
}

function governanceVetoes(run: RunArtifact, findings: Map<string, VerdictFinding>): NavigationItem[] {
  return run.governance
    .filter((finding) => finding.level === 'error')
    .map((finding) => {
      const { severity, note } = severityFor(findings, `policy:governance:${finding.id}`, 'blocking');
      return item({ class: 'governance-veto', severity, scope: finding.scope, identity: `governance:${finding.id}`, why: `${finding.message}${note}` });
    });
}

function legitimacyDenials(authorizations: AuthorizationFact[]): NavigationItem[] {
  return authorizations
    .filter((record) => record.outcome !== 'approve')
    .map((record) => item({ class: 'legitimacy-denial', severity: 'blocking', scope: [], identity: record.identity, why: `Authorization outcome ${record.outcome}${record.reasons.length > 0 ? `: ${record.reasons.join('; ')}` : ''}.` }));
}

function behavioralCounterexamples(run: RunArtifact, findings: Map<string, VerdictFinding>): NavigationItem[] {
  return run.mutations.flatMap((result) => {
    const where = `${result.filePath}:${result.span?.startLine ?? '?'}`;
    if (result.status === 'survived') {
      const { severity, note } = severityFor(findings, `policy:surviving:${result.siteId}`, 'blocking');
      return [item({
        class: 'behavioral-counterexample',
        severity,
        scope: [result.filePath],
        identity: `site:${result.siteId}`,
        why: `Mutant ${JSON.stringify(result.original ?? '')} -> ${JSON.stringify(result.replacement ?? '')} at ${where} survived the test command${note}.`,
        experiment: recheckExperiment(run, [result.filePath, ...focusedTestsFor(run, result.filePath)], `After tightening an assertion, site ${result.siteId} is killed in the new check with a green baseline.`)
      })];
    }
    if (result.status === 'error' || result.status === 'invalid') {
      const { severity, note } = severityFor(findings, `policy:mutation-error:${result.siteId}`, 'blocking');
      return [item({ class: 'behavioral-counterexample', severity, scope: [result.filePath], identity: `site:${result.siteId}`, why: `Mutant at ${where} has no verdict (${result.errorKind ?? result.status}): unknown, not killed${note}.` })];
    }
    return [];
  });
}

function coverageWitnessInsufficiency(run: RunArtifact, findings: Map<string, VerdictFinding>): NavigationItem[] {
  const missing = findings.get('policy:mutation-missing');
  const evidenceMissing = missing ? [item({
    class: 'coverage-witness-insufficiency',
    ...(() => { const { severity, note } = severityFor(findings, 'policy:mutation-missing', 'blocking'); return { severity, why: `${missing.message}: no killed or surviving mutant was measured${note}.` }; })(),
    scope: missing.scope,
    identity: 'mutation-evidence-missing',
    experiment: recheckExperiment(run, [...run.changedFiles], 'The new check measures at least one killed or surviving mutant in the changed scope.')
  })] : [];
  const claims = run.behaviorClaims
    .filter((claim) => claim.status !== 'supported')
    .map((claim) => {
      const { severity, note } = severityFor(findings, `policy:invariant:${claim.invariantId}`, claim.status === 'at-risk' ? 'blocking' : 'warning');
      return item({ class: 'coverage-witness-insufficiency', severity, scope: claim.evidenceSummary?.impactedFiles ?? [], identity: `invariant:${claim.invariantId}`, why: `Invariant ${claim.invariantId} is ${claim.status}${note}.` });
    });
  const coverage = run.complexity
    .filter((entry) => entry.changed && entry.coverageStatus !== undefined && entry.coverageStatus !== 'measured')
    .map((entry) => item({ class: 'coverage-witness-insufficiency', severity: 'warning', scope: [entry.filePath], identity: `coverage:${entry.filePath}#${entry.symbol}`, why: `Coverage of changed ${entry.symbol} is unknown (${entry.coverageStatus}).` }));
  const excluded = run.mutationSelection?.excluded ?? [];
  // Out-of-hunk sites remain in the ledger, not in the queue of missing evidence for a scope with no added lines.
  const exclusions = run.verdict.mutationEvidence === 'not-applicable' || excluded.length === 0 ? [] : [item({
    class: 'coverage-witness-insufficiency',
    severity: 'warning',
    scope: [...new Set(excluded.map((entry) => entry.filePath))],
    identity: 'mutation-selection-exclusions',
    why: `${excluded.length} changed-scope site(s) were not mutation-tested (${[...new Set(excluded.map((entry) => entry.reason))].sort().join(', ')}); their absence from the results is not evidence.`
  })];
  return [...evidenceMissing, ...claims, ...coverage, ...exclusions];
}

function policyBurden(run: RunArtifact): NavigationItem[] {
  const findings = run.verdict.findings
    .filter((finding) => !MAPPED_FINDING_CODES.has(finding.code))
    .map((finding) => item({
      class: 'policy-burden',
      severity: finding.waived ? 'warning' : finding.level === 'error' ? 'blocking' : 'warning',
      scope: finding.scope,
      identity: `policy:${finding.code}:${finding.id}`,
      why: `${finding.message}${finding.waived ? ` (waived by ${finding.waiverId ?? 'a waiver'})` : ''}`
    }));
  const confidence = run.verdict.blockedBy
    .filter((reason) => reason.startsWith('Merge confidence '))
    .map((reason) => item({ class: 'policy-burden', severity: 'blocking', scope: [], identity: 'policy:merge-confidence', why: reason }));
  return [...findings, ...confidence];
}

function contextSuggestions(git: GitContext | undefined): NavigationItem[] {
  return (git?.hints ?? []).map((hint) => item({ class: 'context-suggestion', severity: 'info', scope: [hint.filePath], identity: `git:${hint.hint}:${hint.filePath}`, why: `${hint.filePath}: ${hint.hint} (Git fact, not evidence; it cannot create, clear or outrank an obligation).` }));
}

export function buildNavigation(input: { run: RunArtifact; drift: DriftFact[]; authorizations: AuthorizationFact[]; lineage?: InterventionLineage | undefined; git?: GitContext | undefined }): NavigationProjection {
  const { run } = input;
  const findings = new Map(run.verdict.findings.map((finding) => [finding.id, finding]));
  const queue = [
    ...evidenceInvalidity(run, input.drift, findings),
    ...governanceVetoes(run, findings),
    ...legitimacyDenials(input.authorizations),
    ...behavioralCounterexamples(run, findings),
    ...coverageWitnessInsufficiency(run, findings),
    ...policyBurden(run),
    ...contextSuggestions(input.git)
  ];
  if (run.verdict.blockedBy.length > 0 && !queue.some((entry) => entry.severity === 'blocking')) {
    // The navigation never contradicts a blocked verdict: unmapped block reasons surface as policy burden.
    run.verdict.blockedBy.forEach((reason, index) => queue.push(item({ class: 'policy-burden', severity: 'blocking', scope: [], identity: `verdict:blocked:${index + 1}`, why: reason })));
  }
  queue.sort(compareItems);
  const first = queue.find((entry) => entry.severity === 'blocking');
  const primary = run.nextEvidenceAction?.primaryAction;
  return {
    version: '1',
    kind: 'ts-quality-navigation',
    runId: run.runId,
    derived: true,
    mutationEvidence: run.verdict.mutationEvidence,
    primaryAction: primary ? { kind: primary.kind, title: primary.title, source: 'run.nextEvidenceAction.primaryAction (unchanged)' } : null,
    headline: first ? { class: first.class, identity: first.identity, why: first.why } : { class: 'none', identity: 'none', why: 'No blocking facts for this run.' },
    orderingExplanation: ORDERING_EXPLANATION,
    queue,
    comparisons: [
      { type: 'cache-reuse', basis: 'exact execution fingerprint, source digest and site identity', claim: 'a result marked origin cached is the same observation reused, not a new one' },
      { type: 'aggregate-trend', basis: 'comparable scope, invariants, policy, constitution and mutation selection (ts-quality trend)', claim: 'score movement between comparable runs, not a causal improvement' },
      { type: 'intervention-lineage', basis: 'same site identity, fresh green execution, fixed context except declared test edits', claim: input.lineage ? 'see lineage' : 'not requested (use --intervention-from and --intervention-tests)' }
    ],
    ...(input.lineage ? { lineage: input.lineage } : {}),
    ...(input.git ? { context: { git: input.git } } : {})
  };
}

function experimentText(experiment: NavigationExperiment): string {
  return `   experiment (not run): argv ${JSON.stringify(experiment.argv)} cwd ${experiment.cwd} inputs ${JSON.stringify(experiment.inputs)}; stop when: ${experiment.stopCriteria}`;
}

export function renderNavigationText(nav: NavigationProjection): string {
  const lines = [
    `Navigation for run ${nav.runId} (derived and read-only; nothing ran)`,
    `Primary action (unchanged): ${nav.primaryAction ? `${nav.primaryAction.kind}: ${nav.primaryAction.title}` : 'none'}`,
    `Navigation headline: ${nav.headline.class === 'none' ? nav.headline.why : `${nav.headline.class}: ${nav.headline.why}`}`,
    ...(nav.mutationEvidence === 'not-applicable' ? [MUTATION_NOT_APPLICABLE] : []),
    `Queue (${nav.orderingExplanation.split('. ')[0]}):`
  ];
  nav.queue.forEach((entry, index) => {
    lines.push(`${index + 1}. [${entry.class}, ${entry.severity}] ${entry.identity}: ${entry.why}`);
    if (entry.experiment) {
      lines.push(experimentText(entry.experiment));
    }
  });
  if (nav.queue.length === 0) {
    lines.push('- none');
  }
  if (nav.lineage) {
    lines.push(`Intervention lineage ${nav.lineage.beforeRunId} -> ${nav.lineage.afterRunId} (declared tests: ${nav.lineage.declaredTests.join(', ')}):`);
    for (const site of nav.lineage.sites) {
      lines.push(`- ${site.filePath}:${site.line ?? '?'} ${JSON.stringify(site.original)} -> ${JSON.stringify(site.replacement)}: ${site.status}${site.reason ? ` (${site.reason})` : ''}${site.contextChanges.length > 0 ? ` [${site.contextChanges.join(', ')}]` : ''}`);
    }
    lines.push(nav.lineage.note);
  }
  if (nav.context?.git) {
    const gitContext = nav.context.git;
    lines.push(gitContext.available ? `Git context since ${gitContext.horizon} (${gitContext.note}):` : `Git context unavailable: ${gitContext.reason}`);
    for (const fact of gitContext.files) {
      lines.push(`- ${fact.filePath}: ${fact.commitsSinceHorizon} commit(s), last ${fact.lastCommitAt ?? 'none'}, ${fact.authorCount} author(s)${fact.uncommittedChanges ? ', uncommitted changes' : ''}${fact.renamedFrom ? `, renamed from ${fact.renamedFrom}` : ''}`);
    }
  }
  return `${lines.join('\n')}\n`;
}
