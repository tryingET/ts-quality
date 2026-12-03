import { type RunArtifact, normalizePath, stableStringify } from '../../evidence-model/src/index';

export type LineageContextChange =
  | 'test-deleted'
  | 'undeclared-test-change'
  | 'declared-test-unchanged'
  | 'source-changed'
  | 'support-file-changed'
  | 'config-changed'
  | 'tool-changed'
  | 'command-changed'
  | 'timeout-changed'
  | 'runtime-changed'
  | 'environment-changed'
  | 'dependency-changed'
  | 'policy-changed';

export interface LineageSite {
  siteId: string;
  filePath: string;
  line: number | null;
  original: string | null;
  replacement: string | null;
  status: 'observed-kill-after-declared-intervention' | 'killed-with-context-change' | 'still-survived' | 'unknown';
  reason?: 'no-execution-context' | 'outside-after-scope' | 'site-identity-missing' | 'not-selected-after' | 'no-verdict-after' | 'cached-after' | 'baseline-not-green-after' | undefined;
  contextChanges: LineageContextChange[];
  statement: string;
  clearsObligation: boolean;
}

export interface InterventionLineage {
  comparison: 'intervention-lineage';
  beforeRunId: string;
  afterRunId: string;
  declaredTests: string[];
  contextChanges: LineageContextChange[];
  sites: LineageSite[];
  clearsBroaderInvariants: false;
  note: string;
}

function digestsChanged(before: Record<string, string>, after: Record<string, string>): string[] {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => before[key] !== after[key]).sort((left, right) => left.localeCompare(right));
}

/**
 * Compares an observed survivor in `before` with the same site in `after`. A site counts as cleared only when it
 * was freshly executed and killed behind a green baseline, its identity and source are unchanged, and the only
 * context change is an edit to the declared test files.
 */
export function compareInterventionLineage(before: RunArtifact, after: RunArtifact, declaredTests: string[]): InterventionLineage {
  const declared = [...new Set(declaredTests.map((entry) => normalizePath(entry)))].sort((left, right) => left.localeCompare(right));
  const beforeContext = before.mutationContext;
  const afterContext = after.mutationContext;
  const runChanges: LineageContextChange[] = [];
  if (beforeContext && afterContext) {
    const testChanges = digestsChanged(beforeContext.testFileDigests, afterContext.testFileDigests);
    if (declared.some((file) => beforeContext.testFileDigests[file] !== undefined && afterContext.testFileDigests[file] === undefined)) runChanges.push('test-deleted');
    if (testChanges.some((file) => !declared.includes(file))) runChanges.push('undeclared-test-change');
    if (!declared.some((file) => testChanges.includes(file))) runChanges.push('declared-test-unchanged');
    if (stableStringify(beforeContext.testCommand) !== stableStringify(afterContext.testCommand)) runChanges.push('command-changed');
    if (beforeContext.timeoutMs !== afterContext.timeoutMs) runChanges.push('timeout-changed');
    if (stableStringify(beforeContext.runtime) !== stableStringify(afterContext.runtime)) runChanges.push('runtime-changed');
    if (beforeContext.environmentDigest !== afterContext.environmentDigest) runChanges.push('environment-changed');
    if (digestsChanged(beforeContext.dependencyDigests, afterContext.dependencyDigests).length > 0) runChanges.push('dependency-changed');
    if (stableStringify(beforeContext.tool) !== stableStringify(afterContext.tool)) runChanges.push('tool-changed');
    // Any changed source file can explain a kill, not only the survivor's own file.
    const sourceDigests = (run: RunArtifact): Record<string, string> => Object.fromEntries(run.files.map((entry) => [normalizePath(entry.filePath), entry.digest]));
    const sourceChanged = digestsChanged(sourceDigests(before), sourceDigests(after)).length > 0;
    if (sourceChanged) runChanges.push('source-changed');
    if (!sourceChanged && beforeContext.nonTestFilesDigest !== afterContext.nonTestFilesDigest) runChanges.push('support-file-changed');
  }
  if (before.controlPlane?.configDigest !== after.controlPlane?.configDigest) runChanges.push('config-changed');
  if (stableStringify(before.controlPlane?.policy ?? null) !== stableStringify(after.controlPlane?.policy ?? null)) runChanges.push('policy-changed');

  const excludedAfter = new Set((after.mutationSelection?.excluded ?? []).map((entry) => entry.siteId));
  const observedSurvivors = before.mutations.filter((result) => result.status === 'survived' && result.origin !== 'not-executed');
  const sites = observedSurvivors.map((survivor): LineageSite => {
    const base = { siteId: survivor.siteId, filePath: survivor.filePath, line: survivor.span?.startLine ?? null, original: survivor.original ?? null, replacement: survivor.replacement ?? null };
    const unknown = (reason: NonNullable<LineageSite['reason']>, contextChanges: LineageContextChange[], detail: string): LineageSite => ({
      ...base, status: 'unknown', reason, contextChanges, statement: `observed survivor before; ${detail}; the obligation stays open`, clearsObligation: false
    });
    if (!beforeContext || !afterContext) {
      return unknown('no-execution-context', runChanges, 'a run lacks the recorded execution context needed to compare');
    }
    const afterResult = after.mutations.find((result) => result.siteId === survivor.siteId);
    if (!after.changedFiles.map((entry) => normalizePath(entry)).includes(normalizePath(survivor.filePath))) {
      return unknown('outside-after-scope', runChanges, 'the after run did not include this file in its changed scope');
    }
    if (!afterResult) {
      return excludedAfter.has(survivor.siteId)
        ? unknown('not-selected-after', runChanges, 'the site was not selected after')
        : unknown('site-identity-missing', runChanges, 'no site with the same identity exists after (the source moved or changed)');
    }
    if (after.mutationBaseline?.status !== 'pass') {
      return unknown('baseline-not-green-after', runChanges, 'the after baseline was not green');
    }
    if (afterResult.status === 'error' || afterResult.status === 'invalid' || afterResult.status === 'skipped') {
      return unknown('no-verdict-after', runChanges, `the site has no verdict after (${afterResult.errorKind ?? afterResult.status})`);
    }
    if (afterResult.origin === 'cached') {
      return unknown('cached-after', runChanges, 'the after result is a cached reuse, not a fresh observation');
    }
    const siteChanges: LineageContextChange[] = [...runChanges];
    if (afterResult.status === 'survived') {
      return { ...base, status: 'still-survived', contextChanges: siteChanges, statement: 'observed survivor before; observed survivor after', clearsObligation: false };
    }
    if (siteChanges.length > 0) {
      return { ...base, status: 'killed-with-context-change', contextChanges: siteChanges, statement: `observed survivor before; observed kill after, but the context also changed (${siteChanges.join(', ')}), so the kill is not attributed to the declared test edit`, clearsObligation: false };
    }
    return { ...base, status: 'observed-kill-after-declared-intervention', contextChanges: [], statement: 'observed survivor before; observed kill after declared test edit. This is an observation under a fixed context, not proof that the edit alone is responsible', clearsObligation: true };
  });
  return {
    comparison: 'intervention-lineage',
    beforeRunId: before.runId,
    afterRunId: after.runId,
    declaredTests: declared,
    contextChanges: runChanges,
    sites,
    clearsBroaderInvariants: false,
    note: 'Clearing a mutation site never clears an invariant obligation; that still needs a current focused witness and governance.'
  };
}
