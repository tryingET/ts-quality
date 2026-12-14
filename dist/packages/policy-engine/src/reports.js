"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MUTATION_NOT_APPLICABLE = void 0;
exports.renderPrSummary = renderPrSummary;
exports.renderExplainText = renderExplainText;
exports.renderMarkdownReport = renderMarkdownReport;
const invariant_evidence_1 = require("./invariant-evidence");
function yamlDoubleQuoted(value) {
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}
function withMarkdownMetadata(lines, options) {
    return [
        '---',
        `summary: ${yamlDoubleQuoted(options.summary)}`,
        'read_when:',
        ...options.readWhen.map((item) => `  - ${yamlDoubleQuoted(item)}`),
        `type: ${yamlDoubleQuoted(options.type ?? 'reference')}`,
        '---',
        '',
        ...lines
    ].join('\n');
}
exports.MUTATION_NOT_APPLICABLE = 'Mutation: not applicable (n/a; deletion or metadata regions only, no added lines).';
function renderPrSummary(run) {
    const lines = [];
    const survivingMutants = run.mutations.filter((result) => result.status === 'survived').length;
    const changedHotspot = run.complexity.filter((item) => item.changed).sort((left, right) => right.crap - left.crap)[0];
    lines.push(`# ts-quality summary`);
    lines.push('');
    lines.push(`- Merge confidence: **${run.verdict.mergeConfidence}/100**`);
    lines.push(`- Outcome: **${run.verdict.outcome}**`);
    if (changedHotspot) {
        lines.push(`- Highest-risk changed hotspot: \
\`${changedHotspot.filePath}\` ${changedHotspot.symbol} with CRAP ${changedHotspot.crap}${changedHotspot.coverageStatus && changedHotspot.coverageStatus !== 'measured' ? ` (coverage unknown: ${changedHotspot.coverageStatus})` : ''}`);
    }
    lines.push(run.verdict.mutationEvidence === 'not-applicable'
        ? `- ${exports.MUTATION_NOT_APPLICABLE}`
        : `- Surviving mutants: **${survivingMutants}**`);
    const riskyInvariant = (0, invariant_evidence_1.findFirstRiskyInvariantClaim)(run);
    if (riskyInvariant) {
        lines.push(`- Invariant at risk: **${riskyInvariant.invariantId}**`);
        lines.push(...(0, invariant_evidence_1.renderConciseInvariantProvenance)(riskyInvariant, { linePrefix: '  - ' }));
    }
    if (run.verdict.bestNextAction) {
        lines.push(`- Best next action: ${run.verdict.bestNextAction}`);
    }
    if (run.verdict.blockedBy.length > 0) {
        lines.push('');
        lines.push('## Blocking findings');
        for (const reason of run.verdict.blockedBy) {
            lines.push(`- ${reason}`);
        }
    }
    return withMarkdownMetadata(lines, {
        summary: 'PR-facing summary for a ts-quality run with concise invariant evidence provenance.',
        readWhen: [
            'When pasting a concise ts-quality result into a PR or review surface',
            'When inspecting the generated summary artifact format'
        ]
    });
}
function renderConfidenceBreakdownLines(breakdown, options) {
    const bulletPrefix = options?.bulletPrefix ?? '- ';
    const lines = [`Confidence breakdown: base ${breakdown.base}`];
    for (const penalty of breakdown.penalties) {
        lines.push(`${bulletPrefix}-${penalty.amount} ${penalty.label}${penalty.details.length > 0 ? ` (${penalty.details.join('; ')})` : ''}`);
    }
    for (const credit of breakdown.credits) {
        lines.push(`${bulletPrefix}+${credit.amount} ${credit.label}${credit.details.length > 0 ? ` (${credit.details.join('; ')})` : ''}`);
    }
    lines.push(`${bulletPrefix}final ${breakdown.final}`);
    return lines;
}
function renderSurvivingMutationLines(mutations, options) {
    const bulletPrefix = options?.bulletPrefix ?? '- ';
    const survivors = mutations.filter((item) => item.status === 'survived');
    if (survivors.length === 0) {
        return [];
    }
    const lines = ['Actionable surviving mutants:'];
    for (const survivor of survivors.slice(0, 8)) {
        const location = `${survivor.filePath}:${survivor.span?.startLine ?? 'unknown'}`;
        const mutation = survivor.original && survivor.replacement ? `${survivor.original} -> ${survivor.replacement}` : survivor.operator ?? survivor.siteId;
        lines.push(`${bulletPrefix}${location} ${mutation}`);
        if (survivor.testCommand && survivor.testCommand.length > 0) {
            lines.push(`  command: ${survivor.testCommand.join(' ')}`);
        }
        if (survivor.assertionHint) {
            lines.push(`  next assertion: ${survivor.assertionHint}`);
        }
    }
    return lines;
}
function renderAnalysisWarningLines(warnings, options) {
    if (!warnings || warnings.length === 0) {
        return [];
    }
    const bulletPrefix = options?.bulletPrefix ?? '- ';
    const lines = ['Analysis warnings:'];
    for (const warning of warnings) {
        lines.push(`${bulletPrefix}${warning.message}`);
        if (warning.hint) {
            lines.push(`  hint: ${warning.hint}`);
        }
        for (const evidence of warning.evidence) {
            lines.push(`  evidence: ${evidence}`);
        }
    }
    return lines;
}
function renderExecutionWitnessLines(summary, options) {
    const bulletPrefix = options?.bulletPrefix ?? '- ';
    const lines = [`Execution witnesses: auto-ran ${summary.autoRan.length}, skipped ${summary.skipped.length}`];
    if (summary.autoRan.length > 0) {
        lines.push('Auto-ran:');
        lines.push(...summary.autoRan.map((item) => `${bulletPrefix}${item.invariantId}:${item.scenarioId} -> ${item.outputPath} (${item.receipt.status}; receipt=${item.receiptPath})`));
    }
    if (summary.skipped.length > 0) {
        lines.push('Skipped:');
        lines.push(...summary.skipped.map((item) => `${bulletPrefix}${item.invariantId}:${item.scenarioId} -> ${item.outputPath} (${item.reason.replace(/-/g, ' ')})`));
    }
    return lines;
}
function renderExplainText(run) {
    const lines = [];
    lines.push(`Run ${run.runId}`);
    lines.push(`Changed files: ${run.changedFiles.join(', ') || 'none detected'}`);
    lines.push(`Merge confidence: ${run.verdict.mergeConfidence}/100 (${run.verdict.outcome})`);
    if (run.verdict.confidenceBreakdown) {
        lines.push('');
        lines.push(...renderConfidenceBreakdownLines(run.verdict.confidenceBreakdown));
    }
    if (run.nextEvidenceAction) {
        lines.push('');
        lines.push(`Evidence closure: ${run.nextEvidenceAction.primaryAction.title}`);
        lines.push(`Evidence closure kind: ${run.nextEvidenceAction.primaryAction.kind}`);
        if (typeof run.nextEvidenceAction.primaryAction.expectedConfidenceLift === 'number') {
            lines.push(`Expected confidence lift: +${run.nextEvidenceAction.primaryAction.expectedConfidenceLift}`);
        }
        if (run.nextEvidenceAction.primaryAction.suggestedEditFiles.length > 0) {
            lines.push(`Suggested edit files: ${run.nextEvidenceAction.primaryAction.suggestedEditFiles.join(', ')}`);
        }
        lines.push(`Coverage basis: ${run.nextEvidenceAction.evidenceBasis.coverage.fileCount} file(s)${typeof run.nextEvidenceAction.evidenceBasis.coverage.changedFunctionMinPct === 'number' ? `, changed-function min ${run.nextEvidenceAction.evidenceBasis.coverage.changedFunctionMinPct}%` : typeof run.nextEvidenceAction.evidenceBasis.coverage.minPct === 'number' ? `, min ${run.nextEvidenceAction.evidenceBasis.coverage.minPct}%` : ''}, changed functions under80 ${run.nextEvidenceAction.evidenceBasis.coverage.changedFunctionsUnder80}`);
    }
    if (run.verdict.mutationEvidence === 'not-applicable') {
        lines.push(exports.MUTATION_NOT_APPLICABLE);
    }
    else if (run.nextEvidenceAction) {
        const mutation = run.nextEvidenceAction.evidenceBasis.mutation;
        lines.push(`Mutation basis: ${mutation.killed} killed / ${mutation.sites} site(s), ${mutation.survived} survived`);
    }
    const analysisWarnings = renderAnalysisWarningLines(run.analysisWarnings);
    if (analysisWarnings.length > 0) {
        lines.push('', ...analysisWarnings);
    }
    const survivorLines = renderSurvivingMutationLines(run.mutations);
    if (survivorLines.length > 0) {
        lines.push('', ...survivorLines);
    }
    lines.push('');
    lines.push('Reasons:');
    for (const reason of run.verdict.reasons) {
        lines.push(`- ${reason}`);
    }
    if (run.behaviorClaims.length > 0) {
        lines.push('');
        lines.push('Invariant impact:');
        for (const claim of run.behaviorClaims) {
            lines.push(`- ${claim.invariantId}: ${claim.status}`);
            lines.push(...(0, invariant_evidence_1.renderInvariantEvidenceSummary)(claim));
            for (const evidence of claim.evidence) {
                lines.push(`  - ${evidence}`);
            }
            for (const obligation of claim.obligations) {
                lines.push(`  - obligation: ${obligation.description}`);
            }
        }
    }
    if (run.governance.length > 0) {
        lines.push('');
        lines.push('Governance findings:');
        for (const finding of run.governance) {
            lines.push(`- ${finding.ruleId}: ${finding.message}`);
            for (const evidence of finding.evidence) {
                lines.push(`  - ${evidence}`);
            }
        }
    }
    if (run.executionWitnesses) {
        lines.push('');
        lines.push(...renderExecutionWitnessLines(run.executionWitnesses));
    }
    return lines.join('\n');
}
function renderMarkdownReport(run) {
    const lines = [];
    lines.push('# ts-quality report');
    lines.push('');
    lines.push(`- Run: \`${run.runId}\``);
    lines.push(`- Merge confidence: **${run.verdict.mergeConfidence}/100**`);
    lines.push(`- Outcome: **${run.verdict.outcome}**`);
    lines.push(`- Changed files: ${run.changedFiles.join(', ') || 'none'}`);
    if (run.nextEvidenceAction) {
        lines.push(`- Evidence closure: ${run.nextEvidenceAction.primaryAction.title}`);
        lines.push(`- Evidence closure kind: ${run.nextEvidenceAction.primaryAction.kind}`);
        if (typeof run.nextEvidenceAction.primaryAction.expectedConfidenceLift === 'number') {
            lines.push(`- Expected confidence lift: +${run.nextEvidenceAction.primaryAction.expectedConfidenceLift}`);
        }
        if (run.nextEvidenceAction.primaryAction.suggestedEditFiles.length > 0) {
            lines.push(`- Suggested edit files: ${run.nextEvidenceAction.primaryAction.suggestedEditFiles.join(', ')}`);
        }
        const { coverage, mutation } = run.nextEvidenceAction.evidenceBasis;
        const minimum = typeof coverage.changedFunctionMinPct === 'number'
            ? `, changed-function min ${coverage.changedFunctionMinPct}%`
            : typeof coverage.minPct === 'number' ? `, min ${coverage.minPct}%` : '';
        const counts = run.verdict.mutationEvidence === 'not-applicable'
            ? '' : `; mutation ${mutation.killed}/${mutation.sites} killed, ${mutation.survived} survived`;
        lines.push(`- Evidence basis: coverage ${coverage.fileCount} file(s)${minimum}${counts}`);
    }
    if (run.verdict.mutationEvidence === 'not-applicable') {
        lines.push(`- ${exports.MUTATION_NOT_APPLICABLE}`);
    }
    if (run.verdict.confidenceBreakdown) {
        lines.push('', '## Confidence breakdown', ...renderConfidenceBreakdownLines(run.verdict.confidenceBreakdown, { bulletPrefix: '- ' }));
    }
    const analysisWarnings = renderAnalysisWarningLines(run.analysisWarnings, { bulletPrefix: '- ' });
    if (analysisWarnings.length > 0) {
        lines.push('', '## Analysis warnings', ...analysisWarnings.slice(1));
    }
    const survivorLines = renderSurvivingMutationLines(run.mutations, { bulletPrefix: '- ' });
    if (survivorLines.length > 0) {
        lines.push('', '## Actionable surviving mutants', ...survivorLines.slice(1));
    }
    lines.push('');
    lines.push('## Findings');
    for (const item of run.verdict.findings) {
        lines.push(`- [${item.level}] ${item.message}`);
        for (const evidence of item.evidence) {
            lines.push(`  - ${evidence}`);
        }
        if (item.waived && item.waiverId) {
            lines.push(`  - waived by ${item.waiverId}`);
        }
    }
    lines.push('');
    lines.push('## Invariants');
    for (const claim of run.behaviorClaims) {
        lines.push(`- ${claim.invariantId}: ${claim.status}`);
        lines.push(...(0, invariant_evidence_1.renderInvariantEvidenceSummary)(claim));
        for (const obligation of claim.obligations) {
            lines.push(`  - obligation: ${obligation.description}`);
        }
    }
    lines.push('');
    lines.push('## Governance');
    for (const item of run.governance) {
        lines.push(`- [${item.level}] ${item.ruleId}: ${item.message}`);
    }
    if (run.executionWitnesses) {
        lines.push('');
        lines.push('## Execution witnesses');
        lines.push(...renderExecutionWitnessLines(run.executionWitnesses, { bulletPrefix: '- ' }));
    }
    return withMarkdownMetadata(lines, {
        summary: 'Generated ts-quality report artifact with findings, invariants, and governance outcomes.',
        readWhen: [
            'When reviewing the full markdown report emitted by ts-quality',
            'When checking the generated report artifact contract'
        ]
    });
}
//# sourceMappingURL=reports.js.map