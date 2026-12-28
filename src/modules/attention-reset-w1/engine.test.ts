import { describe, expect, it } from 'vitest';
import {
  checkWarmupPassed,
  computeMedian,
  computePostMarkerSummary,
  createDerivedRng,
  deriveSeedState,
  evaluateResponse,
  generateBlockSpecs,
  summarizeResults,
  type TrialResult,
} from './engine';

function makeResult(overrides: Partial<TrialResult> & { ordinal?: number; cue?: 'D' | 'N'; presence?: 'present' | 'absent'; lag?: 1 | 2 | 3 } = {}): TrialResult {
  const spec = {
    trialId: `B1:g1:k${overrides.lag ?? 1}:o${overrides.ordinal ?? 1}:a0`,
    block: 'B1' as const,
    blockCode: 2,
    ordinal: overrides.ordinal ?? 1,
    group: 1,
    lag: overrides.lag ?? 1,
    cue: overrides.cue ?? 'D',
    presence: overrides.presence ?? 'present',
    attempt: 0,
    cells: [],
    expectedResponse: overrides.presence ?? 'present',
    fallbackUsed: false,
  };
  return {
    spec: overrides.spec ?? spec,
    actualResponse: overrides.actualResponse !== undefined ? overrides.actualResponse : 'present',
    outcome: overrides.outcome ?? 'valid_correct',
    isCorrect: overrides.isCorrect ?? true,
    reactionTimeMs: overrides.reactionTimeMs !== undefined ? overrides.reactionTimeMs : 500,
    inputDevice: overrides.inputDevice !== undefined ? overrides.inputDevice : 'keyboard',
    interrupted: overrides.interrupted ?? false,
    marked: overrides.marked ?? false,
    markerTimestampMs: overrides.markerTimestampMs ?? null,
    pace: overrides.pace ?? 'fixed',
  };
}

describe('VC-M13-SPEC-001 §8.1 Mulberry32 derived PRNG', () => {
  it('matches exact seed=1 test vectors from the spec', () => {
    const vectors = [
      { b: 2, i: 0, a: 0, s: 3668340010, u0: 1507725592, u1: 2974419284 },
      { b: 2, i: 7, a: 1, s: 2976271346, u0: 1066039291, u1: 2463011551 },
      { b: 2, i: 7, a: 2, s: 4138842541, u0: 2729803049, u1: 4151950791 },
      { b: 3, i: 4, a: 1, s: 2915066236, u0: 3348850293, u1: 1042501605 },
    ];
    for (const v of vectors) {
      expect(deriveSeedState(1, v.b, v.i, v.a)).toBe(v.s);
      const rng = createDerivedRng(1, v.b, v.i, v.a);
      expect(rng.nextUint32()).toBe(v.u0);
      expect(rng.nextUint32()).toBe(v.u1);
    }
  });
});

describe('VC-M13-SPEC-001 §6.2 / §8.2 block generation', () => {
  it('generates balanced formal B0/B1/B2 blocks across seeds', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const specs = generateBlockSpecs(seed, 'B1');
      expect(specs).toHaveLength(24);
      const d = specs.filter((s) => s.cue === 'D');
      const n = specs.filter((s) => s.cue === 'N');
      expect(d).toHaveLength(12);
      expect(n).toHaveLength(12);
      for (const cue of ['D', 'N'] as const) {
        for (const lag of [1, 2, 3] as const) {
          const subset = specs.filter((s) => s.cue === cue && s.lag === lag);
          expect(subset).toHaveLength(4);
          expect(subset.filter((s) => s.presence === 'present')).toHaveLength(2);
          expect(subset.filter((s) => s.presence === 'absent')).toHaveLength(2);
        }
      }
      // Target invariant: present => exactly 1 target (0,0), absent => 0 target
      for (const spec of specs) {
        const targetCount = spec.cells.filter((c) => c.shape === 0 && c.pattern === 0).length;
        expect(targetCount).toBe(spec.presence === 'present' ? 1 : 0);
      }
    }
  });

  it('generates balanced warmup (6 trials) and W1 compare (12 trials) blocks', () => {
    const warmup = generateBlockSpecs(42, 'warmup');
    expect(warmup).toHaveLength(6);
    expect(warmup.filter((s) => s.presence === 'present')).toHaveLength(3);
    expect(warmup.filter((s) => s.cue === 'D')).toHaveLength(3);

    const compare = generateBlockSpecs(42, 'compare');
    expect(compare).toHaveLength(12);
    for (const cue of ['D', 'N'] as const) {
      for (const lag of [1, 2, 3] as const) {
        const subset = compare.filter((s) => s.cue === cue && s.lag === lag);
        expect(subset).toHaveLength(2);
        expect(subset.filter((s) => s.presence === 'present')).toHaveLength(1);
      }
    }
  });
});

describe('VC-M13-SPEC-001 §9.1 / §9.2 / §10 scoring', () => {
  it('enforces exact RT boundaries (149.999, 150, 2499.999, 2500)', () => {
    expect(evaluateResponse('present', 'present', 149.999).outcome).toBe('early');
    expect(evaluateResponse('present', 'present', 150).outcome).toBe('valid_correct');
    expect(evaluateResponse('present', 'present', 2499.999).outcome).toBe('valid_correct');
    expect(evaluateResponse('present', 'present', 2500).outcome).toBe('timeout');
    expect(evaluateResponse('present', 'present', 2500).storedRtMs).toBeNull();
  });

  it('matches V01 & V02 synthetic assertions', () => {
    const rows: TrialResult[] = [
      ...Array.from({ length: 12 }, (_, i) => makeResult({ ordinal: i + 1, presence: 'present', outcome: 'valid_correct', isCorrect: true, reactionTimeMs: 400 })),
      ...Array.from({ length: 3 }, (_, i) => makeResult({ ordinal: i + 13, presence: 'present', outcome: 'valid_error', isCorrect: false, actualResponse: 'absent', reactionTimeMs: 500 })),
      ...Array.from({ length: 7 }, (_, i) => makeResult({ ordinal: i + 16, presence: 'present', outcome: 'timeout', isCorrect: false, actualResponse: null, reactionTimeMs: null, inputDevice: null })),
      ...Array.from({ length: 2 }, (_, i) => makeResult({ ordinal: i + 23, presence: 'present', outcome: 'early', isCorrect: false, reactionTimeMs: 100 })),
      ...Array.from({ length: 20 }, (_, i) => makeResult({ ordinal: i + 25, presence: 'absent', outcome: 'valid_correct', isCorrect: true, actualResponse: 'absent', reactionTimeMs: 450 })),
      ...Array.from({ length: 2 }, (_, i) => makeResult({ ordinal: i + 45, presence: 'absent', outcome: 'valid_error', isCorrect: false, actualResponse: 'present', reactionTimeMs: 520 })),
      ...Array.from({ length: 2 }, (_, i) => makeResult({ ordinal: i + 47, presence: 'absent', outcome: 'timeout', isCorrect: false, actualResponse: null, reactionTimeMs: null, inputDevice: null })),
    ];
    const summary = summarizeResults('B1', rows);
    expect(summary.correct).toBe(32);
    expect(summary.accuracy).toBeCloseTo(2 / 3, 10);
    expect(summary.hitRate).toBeCloseTo(12 / 24, 10);
    expect(summary.falseAlarmRate).toBeCloseTo(2 / 24, 10);
    expect(summary.omissionRate).toBeCloseTo(9 / 48, 10);
    expect(summary.earlyRate).toBeCloseTo(2 / 48, 10);

    // V02 median/mean
    expect(computeMedian([200, 300, 600, 900])).toBe(450);
  });

  it('checks warmup pass condition (>=5/6 and >=2 per class)', () => {
    const passRows = [
      makeResult({ presence: 'present', isCorrect: true }),
      makeResult({ presence: 'present', isCorrect: true }),
      makeResult({ presence: 'present', isCorrect: false }),
      makeResult({ presence: 'absent', isCorrect: true }),
      makeResult({ presence: 'absent', isCorrect: true }),
      makeResult({ presence: 'absent', isCorrect: true }),
    ];
    expect(checkWarmupPassed(passRows).passed).toBe(true);

    const failRows = [
      makeResult({ presence: 'present', isCorrect: true }),
      makeResult({ presence: 'present', isCorrect: true }),
      makeResult({ presence: 'present', isCorrect: true }),
      makeResult({ presence: 'absent', isCorrect: true }),
      makeResult({ presence: 'absent', isCorrect: false }),
      makeResult({ presence: 'absent', isCorrect: false }),
    ];
    expect(checkWarmupPassed(failRows).passed).toBe(false);
  });
});

describe('VC-M13-SPEC-001 §9.5 post-marker pairing (V12, V14, V15)', () => {
  it('handles disabled marker and zero-marker states (V07)', () => {
    const off = computePostMarkerSummary([[makeResult()]], false, 'keyboard');
    expect(off.markerCount).toBe(0);
    expect(off.postAccuracy).toBeNull();
    expect(off.postMarkedAccuracyDelta).toBeNull();

    const zero = computePostMarkerSummary([[makeResult()]], true, 'keyboard');
    expect(zero.markerCount).toBe(0);
    expect(zero.postN).toBe(0);
    expect(zero.postMarkedAccuracyDelta).toBeNull();
  });

  it('truncates windows at next marker and block end (V15)', () => {
    const rows = Array.from({ length: 24 }, (_, idx) =>
      makeResult({
        ordinal: idx + 1,
        marked: idx + 1 === 8 || idx + 1 === 10 || idx + 1 === 23,
        cue: 'D',
        presence: 'present',
        lag: 1,
      }),
    );
    const res = computePostMarkerSummary([rows], true, 'keyboard');
    expect(res.markerCount).toBe(3);
    // Windows: [9] (len 1), [11,12,13] (len 3), [24] (len 1) => postN = 5
    expect(res.postN).toBe(5);
  });

  it('commits all-or-nothing pairs and keeps real 0ms RT delta (V14)', () => {
    // 3 full windows (9 post trials) with exact earlier matching controls and RT diffs -40,-10,0,30,90
    const rows: TrialResult[] = [];
    // 9 earlier controls (all D, present, keyboard)
    // Put the 4 error controls furthest back (indices 0..3) and the 5 valid_correct controls
    // nearest to window 1 so nearest-earlier matching pairs all 5 valid_correct pairs with
    // exact RT diffs: -40, -10, 0, 30, 90 (median = 0 ms).
    const ctrlRts = [500, 500, 500, 500, 410, 470, 500, 510, 540];
    for (let i = 0; i < 9; i += 1) {
      rows.push(
        makeResult({
          ordinal: i + 1,
          cue: 'D',
          presence: 'present',
          outcome: i >= 4 ? 'valid_correct' : 'valid_error',
          isCorrect: i >= 4,
          reactionTimeMs: ctrlRts[i]!,
        }),
      );
    }
    const postRts = [500, 500, 500, 500, 500, 500, 500, 500, 500];
    // Window 1 marker at 10, posts 11-13
    rows.push(makeResult({ ordinal: 10, marked: true, cue: 'D', presence: 'present' }));
    for (let i = 0; i < 3; i += 1) {
      rows.push(makeResult({ ordinal: 11 + i, cue: 'D', presence: 'present', outcome: 'valid_correct', isCorrect: true, reactionTimeMs: postRts[i]! }));
    }
    // Window 2 marker at 14, posts 15-17
    rows.push(makeResult({ ordinal: 14, marked: true, cue: 'D', presence: 'present' }));
    for (let i = 0; i < 3; i += 1) {
      rows.push(makeResult({ ordinal: 15 + i, cue: 'D', presence: 'present', outcome: i < 2 ? 'valid_correct' : 'valid_error', isCorrect: i < 2, reactionTimeMs: postRts[3 + i]! }));
    }
    // Window 3 marker at 18, posts 19-21
    rows.push(makeResult({ ordinal: 18, marked: true, cue: 'D', presence: 'present' }));
    for (let i = 0; i < 3; i += 1) {
      rows.push(makeResult({ ordinal: 19 + i, cue: 'D', presence: 'present', outcome: 'valid_error', isCorrect: false, reactionTimeMs: postRts[6 + i]! }));
    }

    const res = computePostMarkerSummary([rows], true, 'keyboard');
    expect(res.pairedN).toBe(9);
    expect(res.pairedRTN).toBe(5);
    expect(res.postMarkedRTDeltaMs).toBe(0);
    expect(res.postMarkedRTDeltaMs).not.toBeNull();
  });

  it('excludes interrupted groups from D/N comparison while retaining main score total', () => {
    const rows: TrialResult[] = [
      makeResult({ ordinal: 1, cue: 'D', lag: 1, presence: 'present', isCorrect: true, interrupted: true }),
      makeResult({ ordinal: 2, cue: 'N', lag: 1, presence: 'present', isCorrect: true, interrupted: false }),
      makeResult({ ordinal: 3, cue: 'D', lag: 2, presence: 'absent', isCorrect: true, interrupted: false }),
      makeResult({ ordinal: 4, cue: 'N', lag: 2, presence: 'absent', isCorrect: true, interrupted: false }),
    ];
    const summary = summarizeResults('B1', rows, false, 1);
    expect(summary.total).toBe(4);
    expect(summary.hasInterruptedGroup).toBe(true);
    expect(summary.comparisonSuppressedReason).toBe('interrupted_group');
    const lag1 = summary.comparisons.find((c) => c.lag === 1)!;
    expect(lag1.dN).toBe(0);
    expect(lag1.nN).toBe(1);
    expect(lag1.deltaAccPct).toBeNull();
    expect(lag1.deltaRtMs).toBeNull();
    const lag2 = summary.comparisons.find((c) => c.lag === 2)!;
    expect(lag2.dN).toBe(1);
    expect(lag2.nN).toBe(1);
    expect(lag2.deltaAccPct).toBe(0);
  });
});
