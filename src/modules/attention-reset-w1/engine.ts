/**
 * VC-M13-SPEC-001 V1.1 — Mode B (Attention Reset) Pure Engine for W1 Prototype
 * Zero side effects, zero DB writes, deterministic Mulberry32 derived PRNG.
 */

import type { InputDevice, SessionInputProfile } from '../../core/types';

export type PaceMode = 'fixed' | 'paced';
export type CueType = 'D' | 'N';
export type Presence = 'present' | 'absent';
export type BlockKey = 'warmup' | 'B0' | 'B1' | 'B2' | 'compare';
export type ResponseValue = 'present' | 'absent';
export type TerminalOutcome = 'valid_correct' | 'valid_error' | 'early' | 'timeout';

export const ALGORITHM_VERSION = 2;
export const EARLY_THRESHOLD_MS = 150;
export const RESPONSE_WINDOW_MS = 2500;
export const PREP_MS = 500;
export const DISTRACTOR_FIXATION_MS = 200;
export const DISTRACTOR_SHOWN_MS = 300;
export const ITI_MS = 300;
export const PACED_CONFIRM_MS = 250;
export const MARKER_THROTTLE_MS = 1000;
export const MAX_REPLACEMENTS_PER_BLOCK = 3;
export const MAX_WARMUP_ATTEMPTS = 2;

export const SHAPES = ['triangle', 'circle', 'square', 'diamond'] as const;
export const PATTERNS = ['hatch', 'dots', 'stripes'] as const;

export interface GridCell {
  readonly shape: number; // 0=triangle, 1=circle, 2=square, 3=diamond
  readonly pattern: number; // 0=hatch, 1=dots, 2=stripes
}

export interface TrialSpec {
  readonly trialId: string;
  readonly block: BlockKey;
  readonly blockCode: number; // §8.1: warmup=0, B0=1, B1=2, B2=3, compare=0 (isolated)
  readonly ordinal: number; // 1-based within block
  readonly group: number; // 1-based group index
  readonly lag: 1 | 2 | 3; // k1/k2/k3
  readonly cue: CueType;
  readonly presence: Presence;
  readonly attempt: number;
  readonly cells: readonly GridCell[]; // length 6 (2x3)
  readonly expectedResponse: ResponseValue;
  readonly fallbackUsed: boolean;
}

export interface TrialResult {
  readonly spec: TrialSpec;
  readonly actualResponse: ResponseValue | null;
  readonly outcome: TerminalOutcome;
  readonly isCorrect: boolean;
  readonly reactionTimeMs: number | null; // null on timeout
  readonly inputDevice: InputDevice | null;
  readonly interrupted: boolean; // group interrupted flag
  readonly marked: boolean;
  readonly markerTimestampMs: number | null;
  readonly pace: PaceMode;
}

export interface LagComparison {
  readonly lag: 1 | 2 | 3;
  readonly dN: number;
  readonly dCorrect: number;
  readonly dValidCorrectRtCount: number;
  readonly dMedianRtMs: number | null;
  readonly nN: number;
  readonly nCorrect: number;
  readonly nValidCorrectRtCount: number;
  readonly nMedianRtMs: number | null;
  readonly deltaAccPct: number | null;
  readonly deltaRtMs: number | null;
}

export interface BlockSummary {
  readonly block: BlockKey;
  readonly total: number;
  readonly correct: number;
  readonly errors: number;
  readonly early: number;
  readonly timeout: number;
  readonly hitCount: number;
  readonly presentTotal: number;
  readonly falseAlarmCount: number;
  readonly absentTotal: number;
  readonly accuracy: number | null;
  readonly hitRate: number | null;
  readonly falseAlarmRate: number | null;
  readonly omissionRate: number | null;
  readonly earlyRate: number | null;
  readonly medianRtMs: number | null;
  readonly meanRtMs: number | null;
  readonly validCorrectRtCount: number;
  readonly inputProfile: SessionInputProfile;
  readonly comparisons: readonly LagComparison[];
  readonly hasInterruptedGroup: boolean;
  readonly comparisonSuppressedReason: 'none' | 'mixed_input' | 'quality_limited' | 'interrupted_group';
}

export interface PostMarkerSummary {
  readonly markerEnabled: boolean;
  readonly markerCount: number;
  readonly postN: number;
  readonly postCorrect: number;
  readonly postAccuracy: number | null;
  readonly candidateN: number;
  readonly pairedN: number;
  readonly pairedRTN: number;
  readonly postMarkedAccuracyDelta: number | null; // percentage points
  readonly postMarkedRTDeltaMs: number | null;
}

/**
 * §8.1 Derived Mulberry32 PRNG
 */
export function deriveSeedState(seed: number, b: number, i: number, a: number): number {
  return (
    (seed >>> 0) ^
    Math.imul(b + 1, 0x9e3779b9) ^
    Math.imul(i, 0x85ebca6b) ^
    Math.imul(a, 0xc2b2ae35)
  ) >>> 0;
}

export class Mulberry32 {
  public state: number;

  constructor(initialState: number) {
    this.state = initialState >>> 0;
  }

  public nextUint32(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), this.state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  public next(): number {
    return this.nextUint32() / 4294967296;
  }
}

export function createDerivedRng(seed: number, b: number, i: number, a: number): Mulberry32 {
  return new Mulberry32(deriveSeedState(seed, b, i, a));
}

export function randomUint32Seed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] ?? 1;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export function fisherYatesShuffle<T>(items: readonly T[], rng: Mulberry32): T[] {
  const arr = [...items];
  for (let j = arr.length - 1; j >= 1; j -= 1) {
    const k = Math.floor(rng.next() * (j + 1));
    const tmp = arr[j]!;
    arr[j] = arr[k]!;
    arr[k] = tmp;
  }
  return arr;
}

function hasMaxRun(cues: readonly CueType[], maxRun: number): boolean {
  let run = 1;
  for (let i = 1; i < cues.length; i += 1) {
    if (cues[i] === cues[i - 1]) {
      run += 1;
      if (run > maxRun) return false;
    } else {
      run = 1;
    }
  }
  return true;
}

export function layoutSignature(cells: readonly GridCell[]): string {
  return cells.map((c) => `${c.shape}${c.pattern}`).join(',');
}

// L1 target = triangle (0) + hatch (0). All other 11 combos are non-targets.
const NON_TARGET_COMBOS: readonly GridCell[] = (() => {
  const list: GridCell[] = [];
  for (let s = 0; s < SHAPES.length; s += 1) {
    for (let p = 0; p < PATTERNS.length; p += 1) {
      if (s === 0 && p === 0) continue;
      list.push({ shape: s, pattern: p });
    }
  }
  return list;
})();

const TARGET_CELL: GridCell = { shape: 0, pattern: 0 };

function generateL1Cells(presence: Presence, rng: Mulberry32): GridCell[] {
  const cells: GridCell[] = [];
  for (let c = 0; c < 6; c += 1) {
    const idx = Math.floor(rng.next() * NON_TARGET_COMBOS.length);
    cells.push(NON_TARGET_COMBOS[idx]!);
  }
  if (presence === 'present') {
    const targetPos = Math.floor(rng.next() * 6);
    cells[targetPos] = TARGET_CELL;
  }
  return cells;
}

export function getBlockCode(block: BlockKey): number {
  switch (block) {
    case 'warmup':
    case 'compare':
      return 0;
    case 'B0':
      return 1;
    case 'B1':
      return 2;
    case 'B2':
      return 3;
  }
}

export function generateTrialSpec(
  seed: number,
  block: BlockKey,
  ordinal: number,
  group: number,
  lag: 1 | 2 | 3,
  cue: CueType,
  presence: Presence,
  attempt: number,
  seenSignatures: Set<string>,
  conditionFallbackUsed: boolean,
): TrialSpec {
  const blockCode = getBlockCode(block);
  const rng = createDerivedRng(seed, blockCode, ordinal, attempt);
  let chosen: GridCell[] | null = null;
  let fallbackUsed = conditionFallbackUsed;

  for (let tries = 0; tries < 100; tries += 1) {
    const candidate = generateL1Cells(presence, rng);
    const sig = layoutSignature(candidate);
    if (!seenSignatures.has(sig)) {
      chosen = candidate;
      seenSignatures.add(sig);
      break;
    }
  }
  if (!chosen) {
    chosen = generateL1Cells(presence, createDerivedRng(seed, blockCode, ordinal, attempt + 1000));
    fallbackUsed = true;
    seenSignatures.add(layoutSignature(chosen));
  }

  return {
    trialId: `${block}:g${group}:k${lag}:o${ordinal}:a${attempt}`,
    block,
    blockCode,
    ordinal,
    group,
    lag,
    cue,
    presence,
    attempt,
    cells: chosen,
    expectedResponse: presence,
    fallbackUsed,
  };
}

export function generateBlockSpecs(
  seed: number,
  block: BlockKey,
  attempt = 0,
): TrialSpec[] {
  const blockCode = getBlockCode(block);
  const condAttempt = block === 'warmup' || block === 'compare' ? attempt : 0;
  const condRng = createDerivedRng(seed, blockCode, 0, condAttempt);
  const seenSignatures = new Set<string>();

  if (block === 'warmup') {
    const cues = fisherYatesShuffle<CueType>(['D', 'N'], condRng);
    const presences = fisherYatesShuffle<Presence>(
      ['present', 'present', 'present', 'absent', 'absent', 'absent'],
      condRng,
    );
    const specs: TrialSpec[] = [];
    for (let idx = 0; idx < 6; idx += 1) {
      const group = Math.floor(idx / 3) + 1;
      const lag = ((idx % 3) + 1) as 1 | 2 | 3;
      specs.push(
        generateTrialSpec(
          seed,
          block,
          idx + 1,
          group,
          lag,
          cues[group - 1]!,
          presences[idx]!,
          attempt,
          seenSignatures,
          false,
        ),
      );
    }
    return specs;
  }

  if (block === 'compare') {
    // W1 quick rhythm comparison: 12 trials (2D, 2N; each (cue, lag) has 1 present & 1 absent)
    const cues = fisherYatesShuffle<CueType>(['D', 'D', 'N', 'N'], condRng);
    const dGroups = cues.map((c, idx) => (c === 'D' ? idx : -1)).filter((x) => x >= 0);
    const nGroups = cues.map((c, idx) => (c === 'N' ? idx : -1)).filter((x) => x >= 0);
    const presGrid: Presence[][] = Array.from({ length: 4 }, () => ['present', 'present', 'present']);
    for (const lagIdx of [0, 1, 2]) {
      const dPres = fisherYatesShuffle<Presence>(['present', 'absent'], condRng);
      dGroups.forEach((gIdx, j) => {
        presGrid[gIdx]![lagIdx] = dPres[j]!;
      });
      const nPres = fisherYatesShuffle<Presence>(['present', 'absent'], condRng);
      nGroups.forEach((gIdx, j) => {
        presGrid[gIdx]![lagIdx] = nPres[j]!;
      });
    }
    const specs: TrialSpec[] = [];
    let ordinal = 1;
    for (let gIdx = 0; gIdx < 4; gIdx += 1) {
      for (let lagIdx = 0; lagIdx < 3; lagIdx += 1) {
        specs.push(
          generateTrialSpec(
            seed,
            block,
            ordinal,
            gIdx + 1,
            (lagIdx + 1) as 1 | 2 | 3,
            cues[gIdx]!,
            presGrid[gIdx]![lagIdx]!,
            attempt,
            seenSignatures,
            false,
          ),
        );
        ordinal += 1;
      }
    }
    return specs;
  }

  // Formal B0 / B1 / B2: 24 trials = 8 groups × 3 trials (4D, 4N, max 2 consecutive)
  let cues: CueType[] | null = null;
  let fallbackUsed = false;
  const baseCues: CueType[] = ['D', 'D', 'D', 'D', 'N', 'N', 'N', 'N'];
  for (let tries = 0; tries < 100; tries += 1) {
    const candidate = fisherYatesShuffle(baseCues, condRng);
    if (hasMaxRun(candidate, 2)) {
      cues = candidate;
      break;
    }
  }
  if (!cues) {
    cues = ['D', 'N', 'N', 'D', 'D', 'N', 'D', 'N'];
    fallbackUsed = true;
  }

  const dGroups = cues.map((c, idx) => (c === 'D' ? idx : -1)).filter((x) => x >= 0);
  const nGroups = cues.map((c, idx) => (c === 'N' ? idx : -1)).filter((x) => x >= 0);
  const presGrid: Presence[][] = Array.from({ length: 8 }, () => ['present', 'present', 'present']);

  for (const lagIdx of [0, 1, 2]) {
    const dPres = fisherYatesShuffle<Presence>(['present', 'present', 'absent', 'absent'], condRng);
    dGroups.forEach((gIdx, j) => {
      presGrid[gIdx]![lagIdx] = dPres[j]!;
    });
    const nPres = fisherYatesShuffle<Presence>(['present', 'present', 'absent', 'absent'], condRng);
    nGroups.forEach((gIdx, j) => {
      presGrid[gIdx]![lagIdx] = nPres[j]!;
    });
  }

  const specs: TrialSpec[] = [];
  let ordinal = 1;
  for (let gIdx = 0; gIdx < 8; gIdx += 1) {
    for (let lagIdx = 0; lagIdx < 3; lagIdx += 1) {
      specs.push(
        generateTrialSpec(
          seed,
          block,
          ordinal,
          gIdx + 1,
          (lagIdx + 1) as 1 | 2 | 3,
          cues[gIdx]!,
          presGrid[gIdx]![lagIdx]!,
          0,
          seenSignatures,
          fallbackUsed,
        ),
      );
      ordinal += 1;
    }
  }
  return specs;
}

export function evaluateResponse(
  expectedResponse: ResponseValue,
  actualResponse: ResponseValue | null,
  reactionTimeMs: number | null,
): { outcome: TerminalOutcome; isCorrect: boolean; storedRtMs: number | null; storedResponse: ResponseValue | null } {
  if (actualResponse === null || reactionTimeMs === null || reactionTimeMs >= RESPONSE_WINDOW_MS) {
    return { outcome: 'timeout', isCorrect: false, storedRtMs: null, storedResponse: null };
  }
  if (reactionTimeMs < EARLY_THRESHOLD_MS) {
    return { outcome: 'early', isCorrect: false, storedRtMs: reactionTimeMs, storedResponse: actualResponse };
  }
  const isCorrect = actualResponse === expectedResponse;
  return {
    outcome: isCorrect ? 'valid_correct' : 'valid_error',
    isCorrect,
    storedRtMs: reactionTimeMs,
    storedResponse: actualResponse,
  };
}

export function computeMedian(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function computeMean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function computeInputProfileFromResults(results: readonly TrialResult[]): SessionInputProfile {
  const devices = new Set<InputDevice>();
  for (const r of results) {
    if (r.inputDevice !== null) devices.add(r.inputDevice);
  }
  if (devices.size === 1) return devices.values().next().value!;
  return 'mixed';
}

export function checkWarmupPassed(results: readonly TrialResult[]): {
  passed: boolean;
  totalCorrect: number;
  presentCorrect: number;
  absentCorrect: number;
} {
  let totalCorrect = 0;
  let presentCorrect = 0;
  let absentCorrect = 0;
  for (const r of results) {
    if (r.isCorrect) {
      totalCorrect += 1;
      if (r.spec.presence === 'present') presentCorrect += 1;
      else absentCorrect += 1;
    }
  }
  const passed = totalCorrect >= 5 && presentCorrect >= 2 && absentCorrect >= 2;
  return { passed, totalCorrect, presentCorrect, absentCorrect };
}

export function summarizeResults(
  block: BlockKey,
  results: readonly TrialResult[],
  qualityLimited = false,
  minRtPerSide = 2,
): BlockSummary {
  const total = results.length;
  let correct = 0;
  let errors = 0;
  let early = 0;
  let timeout = 0;
  let hitCount = 0;
  let presentTotal = 0;
  let falseAlarmCount = 0;
  let absentTotal = 0;
  const validCorrectRts: number[] = [];
  let hasInterruptedGroup = false;

  for (const r of results) {
    if (r.interrupted) hasInterruptedGroup = true;
    if (r.spec.presence === 'present') presentTotal += 1;
    else absentTotal += 1;

    switch (r.outcome) {
      case 'valid_correct':
        correct += 1;
        if (r.spec.presence === 'present') hitCount += 1;
        if (r.reactionTimeMs !== null) validCorrectRts.push(r.reactionTimeMs);
        break;
      case 'valid_error':
        errors += 1;
        if (r.spec.presence === 'absent') falseAlarmCount += 1;
        break;
      case 'early':
        early += 1;
        break;
      case 'timeout':
        timeout += 1;
        break;
    }
  }

  const inputProfile = computeInputProfileFromResults(results);
  const suppressedReason: BlockSummary['comparisonSuppressedReason'] =
    qualityLimited
      ? 'quality_limited'
      : inputProfile === 'mixed'
        ? 'mixed_input'
        : hasInterruptedGroup
          ? 'interrupted_group'
          : 'none';

  const comparisons: LagComparison[] = ([1, 2, 3] as const).map((lag) => {
    const validForLag = results.filter((r) => r.spec.lag === lag && !r.interrupted);
    const dRows = validForLag.filter((r) => r.spec.cue === 'D');
    const nRows = validForLag.filter((r) => r.spec.cue === 'N');
    const dCorrect = dRows.filter((r) => r.isCorrect).length;
    const nCorrect = nRows.filter((r) => r.isCorrect).length;
    const dRts = dRows
      .filter((r) => r.outcome === 'valid_correct' && r.reactionTimeMs !== null)
      .map((r) => r.reactionTimeMs!);
    const nRts = nRows
      .filter((r) => r.outcome === 'valid_correct' && r.reactionTimeMs !== null)
      .map((r) => r.reactionTimeMs!);

    const dMedianRtMs = computeMedian(dRts);
    const nMedianRtMs = computeMedian(nRts);

    const canCompareAcc =
      !qualityLimited && inputProfile !== 'mixed' && dRows.length > 0 && nRows.length > 0;
    const canCompareRt =
      canCompareAcc &&
      dRts.length >= minRtPerSide &&
      nRts.length >= minRtPerSide &&
      dMedianRtMs !== null &&
      nMedianRtMs !== null;

    return {
      lag,
      dN: dRows.length,
      dCorrect,
      dValidCorrectRtCount: dRts.length,
      dMedianRtMs,
      nN: nRows.length,
      nCorrect,
      nValidCorrectRtCount: nRts.length,
      nMedianRtMs,
      deltaAccPct: canCompareAcc ? 100 * (dCorrect / dRows.length - nCorrect / nRows.length) : null,
      deltaRtMs: canCompareRt ? dMedianRtMs - nMedianRtMs : null,
    };
  });

  return {
    block,
    total,
    correct,
    errors,
    early,
    timeout,
    hitCount,
    presentTotal,
    falseAlarmCount,
    absentTotal,
    accuracy: total > 0 ? correct / total : null,
    hitRate: presentTotal > 0 ? hitCount / presentTotal : null,
    falseAlarmRate: absentTotal > 0 ? falseAlarmCount / absentTotal : null,
    omissionRate: total > 0 ? timeout / total : null,
    earlyRate: total > 0 ? early / total : null,
    medianRtMs: computeMedian(validCorrectRts),
    meanRtMs: computeMean(validCorrectRts),
    validCorrectRtCount: validCorrectRts.length,
    inputProfile,
    comparisons,
    hasInterruptedGroup,
    comparisonSuppressedReason: suppressedReason,
  };
}

/**
 * §9.5 Post-Marker Strict Pairing Algorithm
 * Computes descriptive post-marker accuracy and strictly paired D/N-matched deltas.
 */
export function computePostMarkerSummary(
  blocks: readonly (readonly TrialResult[])[],
  markerEnabled: boolean,
  inputProfile: SessionInputProfile,
  qualityLimited = false,
): PostMarkerSummary {
  if (!markerEnabled) {
    return {
      markerEnabled: false,
      markerCount: 0,
      postN: 0,
      postCorrect: 0,
      postAccuracy: null,
      candidateN: 0,
      pairedN: 0,
      pairedRTN: 0,
      postMarkedAccuracyDelta: null,
      postMarkedRTDeltaMs: null,
    };
  }

  let markerCount = 0;
  let postN = 0;
  let postCorrect = 0;
  let candidateN = 0;
  let pairedN = 0;
  let pairedRTN = 0;
  const accDiffs: number[] = [];
  const rtDiffs: number[] = [];

  for (const blockRows of blocks) {
    const windowIndices = new Set<number>();
    const markedIndices = new Set<number>();
    const windows: number[][] = [];

    for (let i = 0; i < blockRows.length; i += 1) {
      if (blockRows[i]!.marked) {
        markerCount += 1;
        markedIndices.add(i);
      }
    }

    // Step 1: Partition windows (up to 3 subsequent trials, cut at next marker, pause/interrupted, or block end)
    for (let i = 0; i < blockRows.length; i += 1) {
      if (!blockRows[i]!.marked) continue;
      const win: number[] = [];
      for (let j = i + 1; j < blockRows.length && win.length < 3; j += 1) {
        const candidate = blockRows[j]!;
        if (candidate.marked || candidate.interrupted) break;
        if (windowIndices.has(j)) break;
        win.push(j);
        windowIndices.add(j);
      }
      windows.push(win);
    }

    // Step 2: Descriptive stats (includes windows of length < 3)
    for (const win of windows) {
      for (const idx of win) {
        postN += 1;
        if (blockRows[idx]!.isCorrect) postCorrect += 1;
      }
    }

    // Step 3 & 4: Strict all-or-nothing pairing for length-3 windows only
    const committedControls = new Set<number>();
    for (const win of windows) {
      if (win.length !== 3) continue;
      const tentative: Array<{ postIdx: number; ctrlIdx: number }> = [];
      const tentativeSet = new Set<number>();

      for (const postIdx of win) {
        const post = blockRows[postIdx]!;
        if (post.inputDevice === null) continue;
        // Find nearest earlier unused trial in same block matching cue, presence, inputDevice
        for (let k = postIdx - 1; k >= 0; k -= 1) {
          if (markedIndices.has(k) || windowIndices.has(k)) continue;
          if (committedControls.has(k) || tentativeSet.has(k)) continue;
          const ctrl = blockRows[k]!;
          if (ctrl.interrupted || ctrl.inputDevice === null) continue;
          if (
            ctrl.spec.cue === post.spec.cue &&
            ctrl.spec.presence === post.spec.presence &&
            ctrl.inputDevice === post.inputDevice
          ) {
            tentative.push({ postIdx, ctrlIdx: k });
            tentativeSet.add(k);
            break;
          }
        }
      }

      candidateN += tentative.length;
      if (tentative.length === 3) {
        for (const pair of tentative) {
          committedControls.add(pair.ctrlIdx);
          pairedN += 1;
          const post = blockRows[pair.postIdx]!;
          const ctrl = blockRows[pair.ctrlIdx]!;
          accDiffs.push((post.isCorrect ? 1 : 0) - (ctrl.isCorrect ? 1 : 0));
          if (
            post.outcome === 'valid_correct' &&
            ctrl.outcome === 'valid_correct' &&
            post.reactionTimeMs !== null &&
            ctrl.reactionTimeMs !== null
          ) {
            pairedRTN += 1;
            rtDiffs.push(post.reactionTimeMs - ctrl.reactionTimeMs);
          }
        }
      }
    }
  }

  const allowDeltas = !qualityLimited && inputProfile !== 'mixed';
  const postMarkedAccuracyDelta =
    allowDeltas && pairedN >= 9 ? 100 * (computeMean(accDiffs) ?? 0) : null;
  const postMarkedRTDeltaMs =
    allowDeltas && pairedRTN >= 5 ? computeMedian(rtDiffs) : null;

  return {
    markerEnabled: true,
    markerCount,
    postN,
    postCorrect,
    postAccuracy: postN > 0 ? postCorrect / postN : null,
    candidateN,
    pairedN,
    pairedRTN,
    postMarkedAccuracyDelta,
    postMarkedRTDeltaMs,
  };
}
