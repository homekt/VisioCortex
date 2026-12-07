/**
 * 程式名稱：demoRunner.test.ts
 * 生成日期：2026-12-05
 * 生成時間：21:15
 * 程式用途：驗證 DemoScheduler 排程取消安全性與確定性示範序列正確性
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildDualNBackDemoSequence,
  DemoScheduler,
  FLANKER_DEMO_TRIALS,
  STROOP_DEMO_TRIALS,
} from './demoRunner';

describe('demoRunner', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('cancels pending timers and invalidates stale tokens on cancelAll/beginRun', () => {
    const scheduler = new DemoScheduler();
    const calls: string[] = [];

    const token1 = scheduler.beginRun();
    expect(scheduler.isActive(token1)).toBe(true);
    scheduler.schedule(token1, 200, () => calls.push('run1-early'));
    scheduler.schedule(token1, 500, () => calls.push('run1-late'));

    vi.advanceTimersByTime(319);
    expect(calls).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(calls).toEqual(['run1-early']);

    const token2 = scheduler.beginRun();
    expect(scheduler.isActive(token1)).toBe(false);
    expect(scheduler.isActive(token2)).toBe(true);
    scheduler.schedule(token2, 100, () => calls.push('run2'));

    vi.advanceTimersByTime(400);
    expect(calls).toEqual(['run1-early', 'run2']);

    scheduler.schedule(token2, 100, () => calls.push('run2-cancelled'));
    scheduler.cancelAll();
    expect(scheduler.isActive(token2)).toBe(false);
    vi.advanceTimersByTime(500);
    expect(calls).toEqual(['run1-early', 'run2']);
  });

  it('provides curated Stroop and Flanker demo trials covering congruent, neutral, and incongruent', () => {
    expect(STROOP_DEMO_TRIALS).toHaveLength(5);
    const stroopConds = new Set(STROOP_DEMO_TRIALS.map((t) => t.condition));
    expect(stroopConds).toEqual(new Set(['congruent', 'incongruent', 'neutral']));

    expect(FLANKER_DEMO_TRIALS).toHaveLength(5);
    const flankerConds = new Set(FLANKER_DEMO_TRIALS.map((t) => t.condition));
    expect(flankerConds).toEqual(new Set(['congruent', 'incongruent', 'neutral']));
  });

  it('builds valid Dual N-Back demo sequences for N=1..4 with all 4 match combinations', () => {
    for (const n of [1, 2, 3, 4]) {
      const seq = buildDualNBackDemoSequence(n);
      expect(seq).toHaveLength(n + 4);
      for (const step of seq) {
        expect(step.position).not.toBe(4);
      }

      for (let i = 0; i < n; i++) {
        expect(seq[i]!.visualMatch).toBe(false);
        expect(seq[i]!.audioMatch).toBe(false);
      }

      for (let i = n; i < seq.length; i++) {
        const cur = seq[i]!;
        const ref = seq[i - n]!;
        expect(cur.visualMatch).toBe(cur.position === ref.position);
        expect(cur.audioMatch).toBe(cur.letter === ref.letter);
      }

      const scored = seq.slice(n);
      expect(scored.some((s) => s.visualMatch && !s.audioMatch)).toBe(true);
      expect(scored.some((s) => !s.visualMatch && s.audioMatch)).toBe(true);
      expect(scored.some((s) => s.visualMatch && s.audioMatch)).toBe(true);
      expect(scored.some((s) => !s.visualMatch && !s.audioMatch)).toBe(true);
    }
  });
});
