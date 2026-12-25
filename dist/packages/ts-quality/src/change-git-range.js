"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GIT_RANGE_DIFF_ARGS = void 0;
exports.validateGitRange = validateGitRange;
exports.generateGitRangeDiff = generateGitRangeDiff;
exports.loadGitRangeDiff = loadGitRangeDiff;
const child_process_1 = require("child_process");
const index_1 = require("../../evidence-model/src/index");
// Pinned so the patch does not depend on user or system git configuration.
const GIT_RANGE_CONFIG = ['core.quotePath=false', 'color.ui=never', 'diff.noprefix=false', 'diff.renames=true', 'diff.relative=false'];
exports.GIT_RANGE_DIFF_ARGS = Object.freeze([
    'diff',
    '-U0',
    '--no-ext-diff',
    '--no-textconv',
    '--no-color',
    '--src-prefix=a/',
    '--dst-prefix=b/',
    '--diff-filter=ACMR',
    '--diff-algorithm=myers',
    '--inter-hunk-context=0',
    '--relative'
]);
const MAX_PATCH_BYTES = 512 * 1024 * 1024;
function revisionArgument(name, value) {
    if (typeof value !== 'string' || value.trim().length === 0) {
        throw new Error(`${name} must be a non-empty string naming a commit`);
    }
    const trimmed = value.trim();
    if (trimmed.startsWith('-')) {
        throw new Error(`${name} must name a commit, not an option: ${trimmed}`);
    }
    return trimmed;
}
/** Config check: `{ base, head? }`, both commit names. */
function validateGitRange(value) {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw new Error('changeSet.gitRange must be an object { base, head? }');
    }
    const record = value;
    const unknownKeys = Object.keys(record).filter((key) => key !== 'base' && key !== 'head');
    if (unknownKeys.length > 0) {
        throw new Error(`changeSet.gitRange has unknown keys: ${unknownKeys.join(', ')}`);
    }
    const base = revisionArgument('changeSet.gitRange.base', record['base']);
    return record['head'] === undefined ? { base } : { base, head: revisionArgument('changeSet.gitRange.head', record['head']) };
}
function git(rootDir, args) {
    const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C' };
    delete env['GIT_DIFF_OPTS'];
    delete env['GIT_EXTERNAL_DIFF'];
    const result = (0, child_process_1.spawnSync)('git', ['--no-optional-locks', ...GIT_RANGE_CONFIG.flatMap((setting) => ['-c', setting]), '-C', rootDir, ...args], {
        encoding: 'utf8',
        env,
        maxBuffer: MAX_PATCH_BYTES
    });
    return {
        ok: result.status === 0 && !result.error,
        stdout: result.stdout ?? '',
        stderr: (result.stderr ?? '').trim() || (result.error?.message ?? ''),
        missing: result.error?.code === 'ENOENT'
    };
}
function resolveCommit(rootDir, name, revision) {
    const resolved = git(rootDir, ['rev-parse', '--verify', '--quiet', '--end-of-options', `${revision}^{commit}`]);
    if (!resolved.ok) {
        throw new Error(`${name} does not name a commit in ${rootDir}: ${revision}`);
    }
    return resolved.stdout.trim();
}
/**
 * Runs git for the configured range and returns the patch with its provenance. Fails closed when `head` is set but
 * is not the checked-out HEAD, or when an analyzed source file differs from HEAD, because then the analyzed source
 * would not be the end of the range.
 */
function generateGitRangeDiff(rootDir, range, sourceFiles) {
    const inside = git(rootDir, ['rev-parse', '--is-inside-work-tree']);
    if (inside.missing) {
        throw new Error('changeSet.gitRange needs git on PATH.');
    }
    if (!inside.ok || inside.stdout.trim() !== 'true') {
        throw new Error(`changeSet.gitRange needs a git work tree; ${rootDir} is not inside one.`);
    }
    const baseCommit = resolveCommit(rootDir, 'changeSet.gitRange.base', range.base);
    const headCommit = resolveCommit(rootDir, 'checked-out HEAD', 'HEAD');
    const rangeArgs = [baseCommit];
    if (range.head !== undefined) {
        const requestedHead = resolveCommit(rootDir, 'changeSet.gitRange.head', range.head);
        if (requestedHead !== headCommit) {
            throw new Error(`changeSet.gitRange.head ${range.head} (${requestedHead}) is not the checked-out HEAD (${headCommit}). Check out ${range.head}, or omit head to diff ${range.base} against the worktree.`);
        }
        const dirty = git(rootDir, ['diff', '--no-ext-diff', '--name-only', '--relative', 'HEAD', '--', '.']);
        if (!dirty.ok) {
            throw new Error(`changeSet.gitRange could not read uncommitted changes: ${dirty.stderr}`);
        }
        const analyzed = new Set(sourceFiles);
        const dirtySources = dirty.stdout.split('\n').map((line) => line.trim()).filter((filePath) => analyzed.has(filePath));
        if (dirtySources.length > 0) {
            const shown = dirtySources.slice(0, 5).join(', ');
            throw new Error(`changeSet.gitRange.head is set but analyzed source differs from ${range.head}: ${shown}${dirtySources.length > 5 ? `, and ${dirtySources.length - 5} more` : ''}. Commit or stash these changes, or omit head to diff against the worktree.`);
        }
        rangeArgs.push(requestedHead);
    }
    const gitArgs = [...exports.GIT_RANGE_DIFF_ARGS, ...rangeArgs, '--', '.'];
    const diff = git(rootDir, gitArgs);
    if (!diff.ok) {
        throw new Error(`changeSet.gitRange: git ${gitArgs.join(' ')} failed: ${diff.stderr}`);
    }
    const version = git(rootDir, ['version']);
    return {
        text: diff.stdout,
        source: {
            kind: 'git-range',
            base: range.base,
            baseCommit,
            ...(range.head !== undefined ? { head: range.head } : {}),
            headCommit,
            target: range.head !== undefined ? 'head' : 'worktree',
            gitVersion: version.ok ? version.stdout.trim() : 'unknown',
            gitArgs: [...GIT_RANGE_CONFIG.flatMap((setting) => ['-c', setting]), ...gitArgs],
            patchDigest: (0, index_1.digestObject)(diff.stdout)
        }
    };
}
/** The changed scope from a git range, limited to the analyzed source files. */
function loadGitRangeDiff(rootDir, range, sourceFiles) {
    const { text, source } = generateGitRangeDiff(rootDir, range, sourceFiles);
    const parsed = (0, index_1.parseUnifiedDiffWithText)(text);
    const analyzed = new Set(sourceFiles);
    return {
        regions: parsed.regions.filter((region) => analyzed.has(region.filePath)),
        addedHunks: parsed.addedHunks.filter((blocks) => blocks.length > 0 && analyzed.has(blocks[0].region.filePath)),
        source
    };
}
//# sourceMappingURL=change-git-range.js.map