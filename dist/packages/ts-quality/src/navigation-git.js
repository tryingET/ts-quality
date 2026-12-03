"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.collectGitContext = collectGitContext;
const child_process_1 = require("child_process");
const index_1 = require("../../evidence-model/src/index");
// Pinned settings so Git facts do not depend on user configuration, never refresh the index and never run fsmonitor.
const GIT_PINNED_CONFIG = ['core.fsmonitor=false', 'core.untrackedCache=false', 'core.quotePath=false', 'log.follow=false', 'log.showSignature=false', 'log.mailmap=false', 'status.showUntrackedFiles=normal', 'diff.renames=true'];
function git(rootDir, args) {
    const result = (0, child_process_1.spawnSync)('git', ['--no-optional-locks', ...GIT_PINNED_CONFIG.flatMap((setting) => ['-c', setting]), '-C', rootDir, ...args], {
        encoding: 'utf8',
        env: { ...process.env, GIT_LITERAL_PATHSPECS: '1', GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C' }
    });
    return { ok: result.status === 0, stdout: (result.stdout ?? '').trim(), missing: result.error?.code === 'ENOENT' };
}
function utcSeconds(iso) {
    return new Date(iso).toISOString().replace(/\.\d{3}Z$/, 'Z');
}
/** Read-only Git facts for the given files, pinned to an explicit ancestor commit. Facts, not evidence. */
function collectGitContext(rootDir, horizon, files) {
    const note = 'Git history facts, not evidence: they never create, clear or outrank an obligation.';
    if (horizon.startsWith('-') || horizon.length === 0) {
        throw new Error(`--git-horizon must name a commit, not an option: ${horizon}`);
    }
    const empty = { horizon, note, files: [], hints: [] };
    const inside = git(rootDir, ['rev-parse', '--is-inside-work-tree']);
    if (inside.missing) {
        return { available: false, reason: 'git-unavailable', ...empty };
    }
    if (inside.stdout !== 'true') {
        return { available: false, reason: 'not-a-git-repository', ...empty };
    }
    const shallow = git(rootDir, ['rev-parse', '--is-shallow-repository']).stdout === 'true';
    const resolved = git(rootDir, ['rev-parse', '--verify', '--quiet', `${horizon}^{commit}`]);
    if (!resolved.ok) {
        return { available: false, reason: 'horizon-not-in-history', shallow, ...empty };
    }
    if (!git(rootDir, ['merge-base', '--is-ancestor', resolved.stdout, 'HEAD']).ok) {
        return { available: false, reason: 'horizon-not-ancestor', shallow, ...empty };
    }
    const head = git(rootDir, ['rev-parse', 'HEAD']).stdout;
    const prefix = git(rootDir, ['rev-parse', '--show-prefix']).stdout;
    const range = `${resolved.stdout}..HEAD`;
    const facts = [...new Set(files.map((entry) => (0, index_1.normalizePath)(entry)))].sort((left, right) => left.localeCompare(right)).map((filePath) => {
        // --follow keeps history across renames, so counts and renamedFrom describe the same file.
        const log = git(rootDir, ['log', '--follow', '--format=%H%x09%aE%x09%cI', range, '--', filePath]).stdout.split('\n').filter(Boolean);
        const status = git(rootDir, ['status', '--porcelain', '--', filePath]).stdout;
        const renames = git(rootDir, ['log', '--follow', '--name-status', '--format=', range, '--', filePath]).stdout.split('\n').filter((line) => /^R\d*\t/.test(line));
        const oldestTopLevel = renames[renames.length - 1]?.split('\t')[1];
        // name-status paths are relative to the repository top level; report them relative to --root like filePath.
        const oldest = oldestTopLevel && prefix && oldestTopLevel.startsWith(prefix) ? oldestTopLevel.slice(prefix.length) : oldestTopLevel;
        return {
            filePath,
            commitsSinceHorizon: log.length,
            lastCommitAt: log[0] ? utcSeconds(log[0].split('\t')[2]) : null,
            authorCount: new Set(log.map((line) => line.split('\t')[1])).size,
            uncommittedChanges: status.length > 0 && !status.startsWith('??'),
            untracked: status.startsWith('??'),
            ...(oldest && oldest !== filePath ? { renamedFrom: oldest } : {})
        };
    });
    const hints = facts.flatMap((fact) => [
        ...(fact.uncommittedChanges ? [{ filePath: fact.filePath, hint: 'uncommitted-changes' }] : []),
        ...(fact.commitsSinceHorizon >= 5 ? [{ filePath: fact.filePath, hint: 'high-churn' }] : []),
        ...(fact.renamedFrom ? [{ filePath: fact.filePath, hint: 'renamed' }] : [])
    ]);
    return { available: true, horizon, horizonCommit: resolved.stdout, head, shallow, note, files: facts, hints };
}
//# sourceMappingURL=navigation-git.js.map