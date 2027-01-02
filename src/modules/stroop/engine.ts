/**
 * 程式名稱：engine.ts
 * 生成日期：2026-12-05
 * 生成時間：15:52
 * 程式用途：實作史楚普測驗（48 題精準配比、2500ms 逾時與 RT<150ms 搶答過濾）引擎
 */

import type { Locale } from '../../core/preferences';
import type { TrialRecord } from '../../core/types';
import { shuffleArray } from '../schulte/engine';

export type StroopColor = 'red' | 'green' | 'blue' | 'yellow';
export type StroopCondition = 'congruent' | 'incongruent' | 'neutral';

export const STROOP_RESPONSE_WINDOW_MS = 2500;
export const STROOP_MIN_VALID_RT_MS = 150;

export const STROOP_COLOR_LABELS: Record<Locale, Record<StroopColor, string>> = {
  'zh-TW': { red: '紅', green: '綠', blue: '藍', yellow: '黃' },
  en: { red: 'RED', green: 'GREEN', blue: 'BLUE', yellow: 'YELLOW' },
  ja: { red: '赤', green: '緑', blue: '青', yellow: '黄' },
  es: { red: 'ROJO', green: 'VERDE', blue: 'AZUL', yellow: 'AMARILLO' },
};

export function getStroopColorLabel(color: StroopColor, locale: Locale = 'en'): string {
  return STROOP_COLOR_LABELS[locale][color];
}

export const STROOP_COLOR_META: Record<
  StroopColor,
  { label: string; textHex: string; bgClass: string; keyHint: string }
> = {
  red: { label: '紅', textHex: '#DC2626', bgClass: 'bg-red-600 text-white', keyHint: 'R / 1' },
  green: { label: '綠', textHex: '#16A34A', bgClass: 'bg-green-600 text-white', keyHint: 'G / 2' },
  blue: { label: '藍', textHex: '#2563EB', bgClass: 'bg-blue-600 text-white', keyHint: 'B / 3' },
  yellow: { label: '黃', textHex: '#D97706', bgClass: 'bg-amber-500 text-slate-950', keyHint: 'Y / 4' },
};

const COLORS: readonly StroopColor[] = ['red', 'green', 'blue', 'yellow'];

export interface StroopStimulus {
  condition: StroopCondition;
  wordText: string;
  inkColor: StroopColor;
}

export function generateStroopTrials(
  rng: () => number = Math.random,
  locale: Locale = 'en',
): StroopStimulus[] {
  const list: StroopStimulus[] = [];
  const labels = STROOP_COLOR_LABELS[locale];

  // 16 congruent: 4 per color
  for (const color of COLORS) {
    for (let i = 0; i < 4; i++) {
      list.push({
        condition: 'congruent',
        wordText: labels[color],
        inkColor: color,
      });
    }
  }

  // 24 incongruent: 6 per ink color (2x each of the 3 conflicting words)
  for (const ink of COLORS) {
    const others = COLORS.filter((c) => c !== ink);
    for (const wordColor of others) {
      for (let rep = 0; rep < 2; rep++) {
        list.push({
          condition: 'incongruent',
          wordText: labels[wordColor],
          inkColor: ink,
        });
      }
    }
  }

  // 8 neutral: 'XXXX', 2 per ink color
  for (const ink of COLORS) {
    for (let i = 0; i < 2; i++) {
      list.push({
        condition: 'neutral',
        wordText: 'XXXX',
        inkColor: ink,
      });
    }
  }

  return shuffleArray(list, rng);
}

export interface StroopMetrics {
  stroopEffectMs: number;
  congruentMeanRtMs: number | null;
  incongruentMeanRtMs: number | null;
  accuracy: number;
  meanReactionTimeMs: number | null;
  validCongruentCount: number;
  validIncongruentCount: number;
}

export function computeStroopMetrics(trials: readonly TrialRecord[]): StroopMetrics {
  const scored = trials.filter((t) => t.isScored);
  const correctCount = scored.filter((t) => t.isCorrect).length;
  const accuracy = scored.length > 0 ? correctCount / scored.length : 0;

  const validAll = scored.filter(
    (t) =>
      t.isCorrect &&
      t.reactionTimeMs !== null &&
      t.reactionTimeMs >= STROOP_MIN_VALID_RT_MS,
  );

  const congRts = validAll
    .filter((t) => t.condition === 'congruent')
    .map((t) => t.reactionTimeMs as number);
  const incongRts = validAll
    .filter((t) => t.condition === 'incongruent')
    .map((t) => t.reactionTimeMs as number);

  const congMean =
    congRts.length > 0 ? congRts.reduce((a, b) => a + b, 0) / congRts.length : null;
  const incongMean =
    incongRts.length > 0 ? incongRts.reduce((a, b) => a + b, 0) / incongRts.length : null;

  const stroopEffectMs =
    congMean !== null && incongMean !== null ? incongMean - congMean : Number.NaN;

  const allValidRts = validAll.map((t) => t.reactionTimeMs as number);
  const meanReactionTimeMs =
    allValidRts.length > 0
      ? allValidRts.reduce((a, b) => a + b, 0) / allValidRts.length
      : null;

  return {
    stroopEffectMs,
    congruentMeanRtMs: congMean,
    incongruentMeanRtMs: incongMean,
    accuracy,
    meanReactionTimeMs,
    validCongruentCount: congRts.length,
    validIncongruentCount: incongRts.length,
  };
}
