import fs from 'fs';
import path from 'path';
import { normalizePath } from './paths';
import { digestObject, fileDigest, readJson } from './text-io';
import {
  ChangedRegion,
  ChangedRegionKind,
  CoverageEvidence,
  LineSpan,
  MutationResult,
  PackageEntity,
  RepositoryEntity
} from './types-core';
import { PolicyFinding, Waiver } from './types-governance';

/** Source and test discovery, glob matching, coverage lookup, package inference, waivers and unified diffs. */

export const DEFAULT_SOURCE_PATTERNS = ['src/**/*.ts', 'src/**/*.tsx', 'src/**/*.js', 'src/**/*.jsx', 'src/**/*.mjs', 'src/**/*.cjs'];
export const DEFAULT_TEST_PATTERNS = [
  'test/**/*.js',
  'test/**/*.mjs',
  'test/**/*.cjs',
  'test/**/*.ts',
  'test/**/*.tsx',
  'tests/**/*.js',
  'tests/**/*.mjs',
  'tests/**/*.cjs',
  'tests/**/*.ts',
  'tests/**/*.tsx',
  '**/*.test.js',
  '**/*.test.mjs',
  '**/*.test.cjs',
  '**/*.test.ts',
  '**/*.test.tsx',
  '**/*.spec.js',
  '**/*.spec.mjs',
  '**/*.spec.cjs',
  '**/*.spec.ts',
  '**/*.spec.tsx'
] as const;
export function listFiles(rootDir: string, options?: { include?: RegExp; excludeDirs?: string[] }): string[] {
  const include = options?.include ?? /./;
  const excludeDirs = new Set((options?.excludeDirs ?? ['node_modules', 'dist', '.git', '.ts-quality']).map((item) => normalizePath(item)));
  const output: string[] = [];

  function visit(currentDir: string): void {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const absolute = path.join(currentDir, entry.name);
      const relative = normalizePath(path.relative(rootDir, absolute));
      if (entry.isDirectory()) {
        if (excludeDirs.has(entry.name) || excludeDirs.has(relative)) {
          continue;
        }
        visit(absolute);
        continue;
      }
      if (include.test(relative)) {
        output.push(relative);
      }
    }
  }

  if (fs.existsSync(rootDir)) {
    visit(rootDir);
  }
  return output.sort();
}
function hasHiddenDirectory(filePath: string): boolean {
  return normalizePath(filePath).split('/').slice(0, -1).some((segment) => segment.startsWith('.') && segment !== '.' && segment !== '..');
}
function patternTargetsHiddenDirectory(pattern: string): boolean {
  return normalizePath(pattern).split('/').some((segment) => segment.startsWith('.') && segment !== '.' && segment !== '..');
}
/**
 * Pattern match for source/test discovery. Hidden directories (.next, .turbo, .cache, generated snapshots such as
 * .ontology/snapshots) hold tool state rather than repository code, so a broad pattern like `**\/*.test.ts` must not
 * reach into them; a pattern that names a hidden directory explicitly (for example `.storybook/**`) still does.
 */
export function matchesDiscoveryPattern(pattern: string, filePath: string): boolean {
  return matchPattern(pattern, filePath) && (!hasHiddenDirectory(filePath) || patternTargetsHiddenDirectory(pattern));
}
export function collectSourceFiles(rootDir: string, patterns: string[] = [...DEFAULT_SOURCE_PATTERNS]): string[] {
  const files = listFiles(rootDir, { include: /\.(ts|tsx|js|jsx|mjs|cjs)$/ });
  return files.filter((filePath) => patterns.some((pattern) => matchesDiscoveryPattern(pattern, filePath)));
}
export function globToRegExp(pattern: string): RegExp {
  const normalized = normalizePath(pattern);
  let output = '^';

  for (let index = 0; index < normalized.length; ) {
    if (normalized.slice(index, index + 3) === '**/') {
      output += '(?:.*/)?';
      index += 3;
      continue;
    }
    if (normalized.slice(index, index + 2) === '**') {
      output += '.*';
      index += 2;
      continue;
    }

    const current = normalized[index] ?? '';
    if (current === '*') {
      output += '[^/]*';
      index += 1;
      continue;
    }

    output += current.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    index += 1;
  }

  output += '$';
  return new RegExp(output);
}
export function matchPattern(pattern: string, value: string): boolean {
  const normalizedPattern = normalizePath(pattern);
  const normalizedValue = normalizePath(value);
  if (normalizedPattern.startsWith('path:')) {
    return matchPattern(normalizedPattern.slice(5), normalizedValue);
  }
  if (!normalizedPattern.includes('*')) {
    return normalizedPattern === normalizedValue;
  }
  return globToRegExp(normalizedPattern).test(normalizedValue);
}
export function matchesAny(patterns: string[], value: string): boolean {
  return patterns.some((pattern) => matchPattern(pattern, value));
}
export interface CoverageResolution {
  match: 'exact' | 'suffix' | 'missing' | 'ambiguous';
  evidence?: CoverageEvidence | undefined;
  candidates?: string[] | undefined;
}
export function resolveCoverageEvidence(filePath: string, coverage: CoverageEvidence[]): CoverageResolution {
  const normalized = normalizePath(filePath);
  const exact = coverage.find((item) => normalizePath(item.filePath) === normalized);
  if (exact) {
    return { match: 'exact', evidence: exact };
  }
  const suffixMatches = coverage.filter((item) => normalizePath(item.filePath).endsWith(`/${normalized}`));
  if (suffixMatches.length === 1) {
    return { match: 'suffix', evidence: suffixMatches[0] };
  }
  if (suffixMatches.length > 1) {
    return { match: 'ambiguous', candidates: suffixMatches.map((item) => normalizePath(item.filePath)).sort((left, right) => left.localeCompare(right)) };
  }
  return { match: 'missing' };
}
export function findCoverageEvidence(filePath: string, coverage: CoverageEvidence[]): CoverageEvidence | undefined {
  return resolveCoverageEvidence(filePath, coverage).evidence;
}
export function repoDigest(rootDir: string, filePaths: string[]): string {
  const entries = filePaths.map((filePath) => ({ filePath, digest: fileDigest(path.join(rootDir, filePath)) }));
  return digestObject(entries);
}
export function inferPackages(rootDir: string): PackageEntity[] {
  const packageJsonFiles = listFiles(rootDir, { include: /package\.json$/ });
  return packageJsonFiles.map((filePath) => {
    const packageDir = normalizePath(path.dirname(filePath));
    const packageJson = readJson<{ name?: string }>(path.join(rootDir, filePath));
    return {
      name: packageJson.name ?? packageDir,
      dir: packageDir === '.' ? '' : packageDir
    };
  });
}
export function resolvePackageName(filePath: string, packages: PackageEntity[]): string | undefined {
  const normalized = normalizePath(filePath);
  const match = packages
    .filter((entry) => normalized === entry.dir || normalized.startsWith(`${entry.dir}/`) || entry.dir === '')
    .sort((left, right) => right.dir.length - left.dir.length)[0];
  return match?.name;
}
export function buildRepositoryEntity(rootDir: string, filePaths: string[]): RepositoryEntity {
  const packages = inferPackages(rootDir);
  return {
    rootDir: normalizePath(rootDir),
    name: path.basename(rootDir),
    packages,
    digest: repoDigest(rootDir, filePaths)
  };
}
export function loadOptionalJsonArray<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) {
    return [];
  }
  return readJson<T[]>(filePath);
}
export function isWaiverActive(waiver: Waiver, nowIso: string): boolean {
  if (!waiver.expiresAt) {
    return true;
  }
  return new Date(nowIso).getTime() <= new Date(waiver.expiresAt).getTime();
}
export function isFindingWaived(finding: PolicyFinding, waivers: Waiver[], nowIso: string): Waiver | undefined {
  return waivers.find((waiver) => waiver.ruleId === (finding.ruleId ?? finding.code) && isWaiverActive(waiver, nowIso) && finding.scope.every((scope) => waiver.scope.some((item) => matchPattern(item, scope) || item === scope)));
}
const HUNK_HEADER_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

function unescapeGitQuotedPath(quoted: string): string {
  const inner = quoted.slice(1, -1);
  const bytes: number[] = [];
  for (let index = 0; index < inner.length; index += 1) {
    const ch = inner[index] as string;
    if (ch !== '\\' || index + 1 >= inner.length) {
      for (const byte of Buffer.from(ch, 'utf8')) {
        bytes.push(byte);
      }
      continue;
    }
    const next = inner[index + 1] as string;
    const octal = inner.slice(index + 1, index + 4);
    if (/^[0-7]{3}$/.test(octal)) {
      bytes.push(parseInt(octal, 8));
      index += 3;
      continue;
    }
    const escaped: Record<string, number> = {
      '\\': 0x5c,
      '"': 0x22,
      a: 0x07,
      b: 0x08,
      f: 0x0c,
      n: 0x0a,
      r: 0x0d,
      t: 0x09,
      v: 0x0b
    };
    const mapped = escaped[next];
    if (mapped !== undefined) {
      bytes.push(mapped);
    } else {
      for (const byte of Buffer.from(next, 'utf8')) {
        bytes.push(byte);
      }
    }
    index += 1;
  }
  return Buffer.from(bytes).toString('utf8');
}

function decodeGitDiffPath(raw: string, stripPrefix: string): string {
  const trimmed = raw.replace(/\t+$/, '');
  const unquoted = trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')
    ? unescapeGitQuotedPath(trimmed)
    : trimmed;
  const withoutPrefix = stripPrefix && unquoted.startsWith(stripPrefix)
    ? unquoted.slice(stripPrefix.length)
    : unquoted;
  return normalizePath(withoutPrefix);
}

function parseDiffGitDestination(line: string): string | undefined {
  const rest = line.slice('diff --git '.length);
  if (!rest) {
    return undefined;
  }
  if (rest.startsWith('"')) {
    let index = 1;
    while (index < rest.length) {
      if (rest[index] === '\\') {
        index += 2;
        continue;
      }
      if (rest[index] === '"') {
        const afterFirst = rest.slice(index + 1).trimStart();
        return afterFirst ? decodeGitDiffPath(afterFirst, 'b/') : undefined;
      }
      index += 1;
    }
    return undefined;
  }
  const quotedSecond = rest.indexOf(' "b/');
  if (quotedSecond >= 0) {
    return decodeGitDiffPath(rest.slice(quotedSecond + 1), 'b/');
  }
  if (rest.startsWith('a/') && rest.length >= 5) {
    const mid = Math.floor(rest.length / 2);
    if (
      rest.length % 2 === 1 &&
      rest[mid] === ' ' &&
      rest.slice(mid + 1, mid + 3) === 'b/' &&
      rest.slice(2, mid) === rest.slice(mid + 3)
    ) {
      return decodeGitDiffPath(rest.slice(mid + 1), 'b/');
    }
  }
  const split = rest.lastIndexOf(' b/');
  return split >= 0 ? decodeGitDiffPath(rest.slice(split + 1), 'b/') : undefined;
}

interface ActiveHunk {
  filePath: string | undefined;
  oldRemaining: number;
  newRemaining: number;
  newCount: number;
  newLine: number;
  hunkSpan: LineSpan;
  bodyLinesSeen: number;
  sawPlus: boolean;
  sawMinus: boolean;
  addedStart: number | undefined;
  addedEnd: number | undefined;
  hasAddedInChangeBlock: boolean;
  pendingDeletionAnchor: number | undefined;
}

export function parseUnifiedDiff(diffText: string): ChangedRegion[] {
  const regions: ChangedRegion[] = [];
  let counter = 0;
  let currentFile: string | undefined;
  let fileEmittedHunk = false;
  let fileIsDeleted = false;
  let fileHasMetadataChange = false;
  let activeHunk: ActiveHunk | undefined;

  const pushRegion = (filePath: string, kind: ChangedRegionKind, span: LineSpan, hunkSpan?: LineSpan): void => {
    const region: ChangedRegion = {
      filePath,
      hunkId: `hunk-${counter++}`,
      kind,
      span
    };
    if (hunkSpan) {
      region.hunkSpan = hunkSpan;
    }
    regions.push(region);
  };

  const flushOpenBlock = (hunk: ActiveHunk): void => {
    if (!hunk.filePath) {
      hunk.addedStart = undefined;
      hunk.addedEnd = undefined;
      hunk.hasAddedInChangeBlock = false;
      hunk.pendingDeletionAnchor = undefined;
      return;
    }
    if (hunk.addedStart !== undefined && hunk.addedEnd !== undefined) {
      pushRegion(hunk.filePath, 'added', { startLine: hunk.addedStart, endLine: hunk.addedEnd }, hunk.hunkSpan);
    } else if (!hunk.hasAddedInChangeBlock && hunk.pendingDeletionAnchor !== undefined) {
      const anchor = hunk.pendingDeletionAnchor;
      pushRegion(hunk.filePath, 'deletion', { startLine: anchor + 1, endLine: anchor }, hunk.hunkSpan);
    }
    hunk.addedStart = undefined;
    hunk.addedEnd = undefined;
    hunk.hasAddedInChangeBlock = false;
    hunk.pendingDeletionAnchor = undefined;
  };

  const finishHunk = (hunk: ActiveHunk): void => {
    if (hunk.filePath) {
      fileEmittedHunk = true;
      if (hunk.bodyLinesSeen === 0 || (!hunk.sawPlus && !hunk.sawMinus)) {
        const kind: ChangedRegionKind = hunk.newCount === 0 ? 'deletion' : 'added';
        pushRegion(hunk.filePath, kind, { ...hunk.hunkSpan }, { ...hunk.hunkSpan });
      } else {
        flushOpenBlock(hunk);
      }
    }
    activeHunk = undefined;
  };

  const flushMetadataIfNeeded = (): void => {
    if (currentFile && !fileEmittedHunk && !fileIsDeleted && fileHasMetadataChange) {
      pushRegion(currentFile, 'metadata', { startLine: 1, endLine: 0 });
    }
  };

  for (const line of diffText.split(/\r?\n/)) {
    if (activeHunk) {
      const isNextHeader =
        line.startsWith('diff --git ') ||
        line.startsWith('--- ') ||
        line.startsWith('+++ ') ||
        HUNK_HEADER_RE.test(line);
      if (activeHunk.bodyLinesSeen === 0 && (isNextHeader || line === '')) {
        finishHunk(activeHunk);
        if (line === '') {
          continue;
        }
      } else {
        if (line.startsWith('\\')) {
          continue;
        }
        if (line.startsWith('+') && activeHunk.newRemaining > 0) {
          activeHunk.bodyLinesSeen += 1;
          activeHunk.sawPlus = true;
          activeHunk.hasAddedInChangeBlock = true;
          activeHunk.pendingDeletionAnchor = undefined;
          if (activeHunk.addedStart === undefined) {
            activeHunk.addedStart = activeHunk.newLine;
          }
          activeHunk.addedEnd = activeHunk.newLine;
          activeHunk.newLine += 1;
          activeHunk.newRemaining -= 1;
        } else if (line.startsWith('-') && activeHunk.oldRemaining > 0) {
          activeHunk.bodyLinesSeen += 1;
          activeHunk.sawMinus = true;
          if (!activeHunk.hasAddedInChangeBlock && activeHunk.pendingDeletionAnchor === undefined) {
            activeHunk.pendingDeletionAnchor = activeHunk.newLine - 1;
          }
          activeHunk.oldRemaining -= 1;
        } else if (
          (line.startsWith(' ') || (line === '' && activeHunk.bodyLinesSeen > 0)) &&
          activeHunk.oldRemaining > 0 &&
          activeHunk.newRemaining > 0
        ) {
          activeHunk.bodyLinesSeen += 1;
          flushOpenBlock(activeHunk);
          activeHunk.newLine += 1;
          activeHunk.oldRemaining -= 1;
          activeHunk.newRemaining -= 1;
        } else {
          finishHunk(activeHunk);
          if (!isNextHeader) {
            continue;
          }
        }
        if (activeHunk && activeHunk.oldRemaining === 0 && activeHunk.newRemaining === 0) {
          finishHunk(activeHunk);
        }
        if (activeHunk || !isNextHeader) {
          continue;
        }
      }
    }

    if (line.startsWith('diff --git ')) {
      flushMetadataIfNeeded();
      currentFile = parseDiffGitDestination(line);
      fileEmittedHunk = false;
      fileIsDeleted = false;
      fileHasMetadataChange = false;
      continue;
    }
    if (line.startsWith('deleted file mode ')) {
      fileIsDeleted = true;
      currentFile = undefined;
      continue;
    }
    if (line.startsWith('rename to ')) {
      fileHasMetadataChange = true;
      currentFile = decodeGitDiffPath(line.slice('rename to '.length), '');
      continue;
    }
    if (line.startsWith('new mode ') || line.startsWith('old mode ')) {
      fileHasMetadataChange = true;
      continue;
    }
    if (line.startsWith('+++ ')) {
      const rawTarget = line.slice(4);
      if (rawTarget.trim() === '/dev/null') {
        fileIsDeleted = true;
        currentFile = undefined;
      } else {
        fileIsDeleted = false;
        currentFile = decodeGitDiffPath(rawTarget, 'b/');
      }
      continue;
    }
    const match = HUNK_HEADER_RE.exec(line);
    if (match) {
      const oldCount = match[2] !== undefined ? Number(match[2]) : 1;
      const newStart = Number(match[3]);
      const newCount = match[4] !== undefined ? Number(match[4]) : 1;
      const hunkSpan: LineSpan = newCount === 0
        ? { startLine: newStart + 1, endLine: newStart }
        : { startLine: newStart, endLine: newStart + newCount - 1 };
      activeHunk = {
        filePath: fileIsDeleted ? undefined : currentFile,
        oldRemaining: oldCount,
        newRemaining: newCount,
        newCount,
        newLine: newCount === 0 ? newStart + 1 : newStart,
        hunkSpan,
        bodyLinesSeen: 0,
        sawPlus: false,
        sawMinus: false,
        addedStart: undefined,
        addedEnd: undefined,
        hasAddedInChangeBlock: false,
        pendingDeletionAnchor: undefined
      };
      if (oldCount === 0 && newCount === 0) {
        finishHunk(activeHunk);
      }
    }
  }

  if (activeHunk) {
    finishHunk(activeHunk);
  }
  flushMetadataIfNeeded();
  return regions;
}
export function summarizeMutationScore(results: MutationResult[]): { killed: number; survived: number; total: number; measured: boolean; score: number } {
  const killed = results.filter((result) => result.status === 'killed').length;
  const survived = results.filter((result) => result.status === 'survived').length;
  const total = killed + survived;
  return {
    killed,
    survived,
    total,
    measured: total > 0,
    score: total === 0 ? 0 : killed / total
  };
}
export function changedFileSet(changedFiles: string[], changedRegions: ChangedRegion[]): Set<string> {
  return new Set([...changedFiles.map((item) => normalizePath(item)), ...changedRegions.map((item) => normalizePath(item.filePath))]);
}
export function spanOverlaps(line: number, span: LineSpan): boolean {
  return line >= span.startLine && line <= span.endLine;
}
