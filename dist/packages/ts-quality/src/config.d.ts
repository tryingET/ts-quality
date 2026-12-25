import { type Agent, type ConstitutionRule, type InvariantSpec, type OverrideRecord, type Waiver, type Approval, type ParsedDiff } from '../../evidence-model/src/index';
import { type ChangeGitRange } from './change-git-range';
export interface TsQualityConfig {
    version?: string;
    sourcePatterns?: string[];
    testPatterns?: string[];
    coverage?: {
        lcovPath?: string;
        generateCommand?: string[];
        generateWhenMissing?: boolean;
        generateTimeoutMs?: number;
    };
    mutations?: {
        testCommand: string[];
        coveredOnly?: boolean;
        timeoutMs?: number;
        maxSites?: number;
        /** Stop launching new mutants after this many milliseconds of mutant execution; unrun sites stay unobserved. */
        maxDurationMs?: number;
        /** Explicit target specs: file:<path>, span:<path>:<a>-<b>, symbol:<path>#<kind:name>[@<a>-<b>], site:<id>. */
        targets?: string[];
        runtimeMirrorRoots?: string[];
    };
    policy?: {
        maxChangedCrap?: number;
        minMutationScore?: number;
        minMergeConfidence?: number;
    };
    changeSet?: {
        files?: string[];
        diffFile?: string;
        /** ts-quality runs git for this range itself (AK11680); exclusive with diffFile. */
        gitRange?: ChangeGitRange;
    };
    invariantsPath?: string;
    constitutionPath?: string;
    agentsPath?: string;
    approvalsPath?: string;
    waiversPath?: string;
    overridesPath?: string;
    attestationsDir?: string;
    trustedKeysDir?: string;
}
export interface LoadedContext {
    rootDir: string;
    configPath: string;
    config: Required<TsQualityConfig>;
}
export declare function loadModuleFile<T>(filePath: string): T;
export declare function findConfigPath(rootDir: string): string;
export declare function loadContext(rootDir: string, explicitConfigPath?: string): LoadedContext;
export declare function loadInvariants(rootDir: string, relativePath: string): InvariantSpec[];
export declare function loadConstitution(rootDir: string, relativePath: string): ConstitutionRule[];
export declare function loadAgents(rootDir: string, relativePath: string): Agent[];
export declare function loadWaivers(rootDir: string, relativePath: string): Waiver[];
export declare function loadApprovals(rootDir: string, relativePath: string): Approval[];
export declare function loadOverrides(rootDir: string, relativePath: string): OverrideRecord[];
export declare function loadChangedRegions(rootDir: string, diffFileRelative: string): ParsedDiff['regions'];
export declare function loadChangeDiff(rootDir: string, diffFileRelative: string | undefined): ParsedDiff;
