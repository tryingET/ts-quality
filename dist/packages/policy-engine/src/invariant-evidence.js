"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isRiskyInvariantClaim = isRiskyInvariantClaim;
exports.invariantModeSummary = invariantModeSummary;
exports.riskyInvariantReasonLines = riskyInvariantReasonLines;
exports.findFirstRiskyInvariantClaim = findFirstRiskyInvariantClaim;
exports.renderConciseInvariantProvenance = renderConciseInvariantProvenance;
exports.renderInvariantEvidenceSummary = renderInvariantEvidenceSummary;
function isRiskyInvariantClaim(claim) {
    return claim.status === 'unsupported' || claim.status === 'at-risk';
}
function scenarioSummaryLabel(result) {
    if (result.supported && result.supportKind === 'execution-witness') {
        return 'execution-backed witness matched';
    }
    if (result.supported) {
        return 'deterministic lexical witness matched';
    }
    if (result.supportGap === 'missing-assertion') {
        return 'matching keywords were present in one focused test case but no assertion-like check anchored them';
    }
    if (result.supportGap === 'split-focused-test-cases') {
        return 'happy-path and failure-path evidence was split across focused test cases';
    }
    const missing = [];
    if (!result.keywordsMatched) {
        missing.push('keywords');
    }
    if (!result.failurePathKeywordsMatched) {
        missing.push('failure-path');
    }
    return `missing ${missing.join(' + ')} evidence`;
}
function invariantModeSummary(claim) {
    const summary = claim.evidenceSummary;
    if (!summary || summary.subSignals.length === 0) {
        return undefined;
    }
    const parts = [
        summary.evidenceSemanticsSummary ? `Invariant evidence semantics: ${summary.evidenceSemanticsSummary}` : undefined,
        `Invariant evidence modes: ${summary.subSignals.map((item) => `${item.signalId}=${item.mode}`).join('; ')}`
    ].filter((item) => Boolean(item));
    return parts.join('; ');
}
const INVARIANT_SUPPORT_SIGNAL_IDS = new Set(['focused-test-alignment', 'execution-witness', 'scenario-support']);
function uniqueSorted(values) {
    return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}
function residualPressureSignalIds(claim) {
    const summary = claim.evidenceSummary;
    if (!summary || summary.evidenceSemantics !== 'execution-backed') {
        return [];
    }
    const supportSignalsClear = summary.subSignals
        .filter((item) => item.signalId === 'execution-witness' || item.signalId === 'scenario-support')
        .every((item) => item.level === 'clear' && item.mode !== 'missing');
    if (!supportSignalsClear) {
        return [];
    }
    return uniqueSorted(summary.subSignals
        .filter((item) => !INVARIANT_SUPPORT_SIGNAL_IDS.has(item.signalId))
        .filter((item) => item.level === 'warning' || item.level === 'missing' || item.mode === 'missing')
        .map((item) => item.signalId));
}
function riskyInvariantReasonLines(claims) {
    const residualPressure = claims
        .map((claim) => ({ claim, signals: residualPressureSignalIds(claim) }))
        .filter((item) => item.signals.length > 0);
    const residualClaimIds = new Set(residualPressure.map((item) => item.claim.id));
    const lines = [];
    const evidenceGapCount = claims.filter((claim) => !residualClaimIds.has(claim.id)).length;
    if (evidenceGapCount > 0) {
        lines.push(`${evidenceGapCount} invariant(s) need stronger test evidence or failure-path coverage.`);
    }
    if (residualPressure.length > 0) {
        const signals = uniqueSorted(residualPressure.flatMap((item) => item.signals));
        lines.push(`${residualPressure.length} execution-backed invariant(s) still carry residual evidence pressure: ${signals.join(', ')}.`);
    }
    return lines;
}
function formatInvariantSubSignal(subSignal) {
    return `${subSignal.signalId} [${subSignal.level}; mode=${subSignal.mode}]: ${subSignal.summary}`;
}
function findFirstRiskyInvariantClaim(run) {
    return run.behaviorClaims.find((claim) => isRiskyInvariantClaim(claim));
}
function renderConciseInvariantProvenance(claim, options) {
    const summary = claim.evidenceSummary;
    if (!summary || summary.subSignals.length === 0) {
        return [];
    }
    const linePrefix = options?.linePrefix ?? '';
    const maxSignals = options?.maxSignals ?? 3;
    const modeCounts = summary.subSignals.reduce((counts, item) => {
        counts[item.mode] += 1;
        return counts;
    }, { explicit: 0, inferred: 0, missing: 0 });
    const projectedSignals = summary.subSignals
        .filter((item) => item.mode !== 'explicit' || item.level !== 'clear')
        .slice(0, maxSignals);
    const signalsToRender = projectedSignals.length > 0 ? projectedSignals : summary.subSignals.slice(0, Math.min(2, maxSignals));
    return [
        ...(summary.evidenceSemanticsSummary ? [`${linePrefix}Evidence semantics: ${summary.evidenceSemanticsSummary}`] : []),
        `${linePrefix}Evidence provenance: explicit ${modeCounts.explicit}, inferred ${modeCounts.inferred}, missing ${modeCounts.missing}`,
        ...signalsToRender.map((item) => `${linePrefix}${formatInvariantSubSignal(item)}`)
    ];
}
function renderInvariantSubSignals(claim) {
    const summary = claim.evidenceSummary;
    if (!summary || summary.subSignals.length === 0) {
        return [];
    }
    const lines = ['  - sub-signals:'];
    for (const subSignal of summary.subSignals) {
        lines.push(`    - ${formatInvariantSubSignal(subSignal)}`);
        for (const fact of subSignal.facts) {
            lines.push(`      - ${fact}`);
        }
    }
    return lines;
}
function renderInvariantEvidenceSummary(claim, indent = '  - ') {
    const summary = claim.evidenceSummary;
    if (!summary) {
        return [];
    }
    const changedFunctions = summary.changedFunctions.length > 0
        ? summary.changedFunctions.map((item) => `${item.symbol} (${item.filePath}, coverage ${item.coveragePct}%, CRAP ${item.crap})`).join('; ')
        : 'none';
    const scenarioResults = summary.scenarioResults.length > 0
        ? summary.scenarioResults.map((item) => `${item.scenarioId}=${scenarioSummaryLabel(item)}`).join('; ')
        : 'none';
    return [
        ...(summary.evidenceSemanticsSummary ? [`${indent}evidence semantics: ${summary.evidenceSemanticsSummary}`] : []),
        `${indent}impacted files: ${summary.impactedFiles.join(', ') || 'none'}`,
        `${indent}focused tests: ${summary.focusedTests.join(', ') || 'none'}`,
        `${indent}changed functions: ${changedFunctions}`,
        `${indent}changed functions under 80% coverage: ${summary.changedFunctionsUnder80Coverage}; max changed CRAP: ${summary.maxChangedCrap}`,
        `${indent}mutation scope: ${summary.mutationSitesInScope} site(s), ${summary.killedMutantsInScope} killed, ${summary.survivingMutantsInScope} survived`,
        `${indent}scenario results: ${scenarioResults}`,
        ...renderInvariantSubSignals(claim)
    ];
}
//# sourceMappingURL=invariant-evidence.js.map