import { type ChangeSourceRecord, type ParsedDiff } from '../../evidence-model/src/index';
/**
 * `changeSet.gitRange`: ts-quality, not a consumer wrapper, generates the changed-scope diff (decision
 * docs/decisions/2026-12-25-ts-quality-owns-diff-generation.md, AK10712; implementation AK11680).
 */
export interface ChangeGitRange {
    base: string;
    head?: string | undefined;
}
export declare const GIT_RANGE_DIFF_ARGS: readonly string[];
/** Config check: `{ base, head? }`, both commit names. */
export declare function validateGitRange(value: unknown): ChangeGitRange | undefined;
/**
 * Runs git for the configured range and returns the patch with its provenance. Fails closed when `head` is set but
 * is not the checked-out HEAD, or when an analyzed source file differs from HEAD, because then the analyzed source
 * would not be the end of the range.
 */
export declare function generateGitRangeDiff(rootDir: string, range: ChangeGitRange, sourceFiles: string[]): {
    text: string;
    source: ChangeSourceRecord;
};
/** The changed scope from a git range, limited to the analyzed source files. */
export declare function loadGitRangeDiff(rootDir: string, range: ChangeGitRange, sourceFiles: string[]): ParsedDiff & {
    source: ChangeSourceRecord;
};
