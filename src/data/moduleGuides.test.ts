/**
 * 程式名稱：moduleGuides.test.ts
 * 生成日期：2026-12-05
 * 生成時間：16:46
 * 程式用途：驗證九大模組科學原理與方法完整覆蓋及個人最佳成績（PB）計算規則
 */

import { describe, expect, it } from 'vitest';
import type { ModuleId, SessionRecord } from '../core/types';
import { computePersonalBest, formatSessionMetric, MODULE_GUIDES } from './moduleGuides';

const ALL_MODULES = [
  'schulte',
  'mot',
  'tmt',
  'stroop',
  'flanker',
  'sdmt',
  'dual-n-back',
  'corsi',
  'rsvp',
] as const;

function makeSession(
  moduleId: ModuleId,
  value: number,
  sessionId = `${moduleId}-${value}`,
): SessionRecord {
  return {
    sessionId,
    moduleId,
    variant: 'default',
    startedAt: '2026-12-05T08:00:00.000Z',
    durationMs: 10000,
    inputProfile: 'mouse',
    viewportWidth: 1440,
    viewportHeight: 900,
    primaryMetricName: 'metric',
    primaryMetricValue: value,
    accuracy: 1,
    meanReactionTimeMs: 500,
    qualityFlags: { hadFrameDrop: false, hadVisibilityHidden: false, hadAudioFallback: false },
    metadata: {},
    trials: [],
  };
}

describe('moduleGuides & personal best helpers', () => {
  it('provides complete scientific principle, methods, and metric explanation for all 9 modules', () => {
    for (const id of ALL_MODULES) {
      const guide = MODULE_GUIDES[id];
      expect(guide).toBeDefined();
      expect(guide.id).toBe(id);
      expect(guide.principle.length).toBeGreaterThan(30);
      expect(guide.methods.length).toBeGreaterThanOrEqual(3);
      expect(guide.metricExplanation.length).toBeGreaterThan(20);
    }
  });

  it('computes personal best correctly for lower-is-better vs higher-is-better and skips NaN', () => {
    const schulteBest = computePersonalBest('schulte', [
      makeSession('schulte', 12400),
      makeSession('schulte', 8500),
      makeSession('schulte', 9900),
    ]);
    expect(schulteBest?.primaryMetricValue).toBe(8500);
    expect(formatSessionMetric(schulteBest!)).toBe('8500.0 ms');

    const motBest = computePersonalBest('mot', [
      makeSession('mot', 180),
      makeSession('mot', 245.5),
      makeSession('mot', 210),
    ]);
    expect(motBest?.primaryMetricValue).toBe(245.5);

    const stroopBest = computePersonalBest('stroop', [
      makeSession('stroop', Number.NaN, 'nan-1'),
      makeSession('stroop', 95),
      makeSession('stroop', 120),
    ]);
    expect(stroopBest?.primaryMetricValue).toBe(95);

    expect(computePersonalBest('stroop', [makeSession('stroop', Number.NaN)])).toBeNull();
    expect(computePersonalBest('corsi', [])).toBeNull();
  });

  it('uses comprehension for RSVP ranking while retaining legacy playback records', () => {
    const legacyFast = { ...makeSession('rsvp', 900), primaryMetricName: 'wpm', accuracy: null };
    const legacyQuiz = { ...makeSession('rsvp', 350), primaryMetricName: 'wpm', accuracy: 2 / 3 };
    const currentQuiz = { ...makeSession('rsvp', 1), primaryMetricName: 'comprehensionAccuracy' };

    expect(formatSessionMetric(legacyFast)).toBe('900 WPM · —');
    expect(formatSessionMetric(legacyQuiz)).toBe('67%');
    expect(computePersonalBest('rsvp', [legacyFast])).toBeNull();
    expect(computePersonalBest('rsvp', [legacyFast, legacyQuiz, currentQuiz])).toBe(currentQuiz);
  });
});
