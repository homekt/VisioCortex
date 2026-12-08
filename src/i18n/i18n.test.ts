/**
 * 程式名稱：i18n.test.ts
 * 生成日期：2026-12-05
 * 生成時間：21:55
 * 程式用途：驗證繁中、英語與日語字典覆蓋、模組科學說明、度量格式化、Stroop 詞彙及 RSVP 日語斷詞
 */

import { describe, expect, it } from 'vitest';
import type { Locale } from '../core/preferences';
import type { ModuleId } from '../core/types';
import { formatSessionMetric, getModuleGuide } from '../data/moduleGuides';
import {
  ALL_BUILTIN_PASSAGES,
  JAPANESE_BUILTIN_PASSAGES,
  SPANISH_BUILTIN_PASSAGES,
  tokenizeRsvpText,
} from '../modules/rsvp/engine';
import { generateStroopTrials } from '../modules/stroop/engine';
import { MESSAGES_BY_LOCALE } from './context';

const LOCALES: readonly Locale[] = ['zh-TW', 'en', 'ja', 'es'];
const ALL_MODULES: readonly ModuleId[] = [
  'schulte',
  'mot',
  'tmt',
  'stroop',
  'flanker',
  'sdmt',
  'dual-n-back',
  'corsi',
  'rsvp',
];

describe('multilingual i18n & localized engines', () => {
  it('provides complete UI dictionaries and guides for zh-TW, en, and ja across all 9 modules', () => {
    for (const locale of LOCALES) {
      const msg = MESSAGES_BY_LOCALE[locale];
      expect(msg.common.autoDemo.length).toBeGreaterThan(0);
      expect(msg.dashboard.title.length).toBeGreaterThan(0);

      for (const moduleId of ALL_MODULES) {
        expect(msg.nav.modules[moduleId].label.length).toBeGreaterThan(0);
        const guide = getModuleGuide(moduleId, locale);
        expect(guide.id).toBe(moduleId);
        expect(guide.principle.length).toBeGreaterThan(20);
        expect(guide.methods.length).toBeGreaterThanOrEqual(3);
        expect(guide.metricExplanation.length).toBeGreaterThan(15);
      }
    }
  });

  it('formats metrics cleanly per locale', () => {
    expect(formatSessionMetric({ moduleId: 'corsi', primaryMetricValue: 5 }, 'zh-TW')).toBe('5 塊');
    expect(formatSessionMetric({ moduleId: 'corsi', primaryMetricValue: 5 }, 'en')).toBe('5 blocks');
    expect(formatSessionMetric({ moduleId: 'corsi', primaryMetricValue: 5 }, 'ja')).toBe('5 個');
    expect(formatSessionMetric({ moduleId: 'corsi', primaryMetricValue: 5 }, 'es')).toBe('5 bloques');

    expect(formatSessionMetric({ moduleId: 'sdmt', primaryMetricValue: 42 }, 'zh-TW')).toBe('42 題');
    expect(formatSessionMetric({ moduleId: 'sdmt', primaryMetricValue: 42 }, 'en')).toBe('42 pts');
    expect(formatSessionMetric({ moduleId: 'sdmt', primaryMetricValue: 42 }, 'ja')).toBe('42 問');
    expect(formatSessionMetric({ moduleId: 'sdmt', primaryMetricValue: 42 }, 'es')).toBe('42 pts');

    expect(formatSessionMetric({ moduleId: 'stroop', primaryMetricValue: Number.NaN }, 'en')).toBe(
      'Insufficient valid trials',
    );
    expect(formatSessionMetric({ moduleId: 'stroop', primaryMetricValue: Number.NaN }, 'ja')).toBe(
      '有効試行不足',
    );
    expect(formatSessionMetric({ moduleId: 'stroop', primaryMetricValue: Number.NaN }, 'es')).toBe(
      'Ensayos válidos insuficientes',
    );
  });

  it('generates localized Stroop word stimuli for en, ja, and es', () => {
    const enWords = new Set(generateStroopTrials(Math.random, 'en').map((t) => t.wordText));
    expect(enWords).toEqual(new Set(['RED', 'GREEN', 'BLUE', 'YELLOW', 'XXXX']));

    const jaWords = new Set(generateStroopTrials(Math.random, 'ja').map((t) => t.wordText));
    expect(jaWords).toEqual(new Set(['赤', '緑', '青', '黄', 'XXXX']));

    const esWords = new Set(generateStroopTrials(Math.random, 'es').map((t) => t.wordText));
    expect(esWords).toEqual(new Set(['ROJO', 'VERDE', 'AZUL', 'AMARILLO', 'XXXX']));
  });

  it('includes the expanded built-in RSVP bank in all four languages and tokenizes text', () => {
    expect(JAPANESE_BUILTIN_PASSAGES).toHaveLength(2);
    expect(SPANISH_BUILTIN_PASSAGES).toHaveLength(2);
    expect(ALL_BUILTIN_PASSAGES).toHaveLength(17);
    expect(new Set(ALL_BUILTIN_PASSAGES.map((p) => p.id)).size).toBe(17);
    for (const [language, count] of Object.entries({ 'zh-TW': 5, en: 4, ja: 4, es: 4 })) {
      expect(ALL_BUILTIN_PASSAGES.filter((p) => p.language === language)).toHaveLength(count);
    }
    for (const p of ALL_BUILTIN_PASSAGES) {
      expect(p.questions).toHaveLength(3);
      for (const q of p.questions) {
        expect(new Set(q.options).size).toBe(4);
        expect(q.options[q.correctIndex]).toBeTruthy();
      }
    }

    const jaTokens = tokenizeRsvpText('人間の脳は毎日膨大な情報を処理しています。');
    expect(jaTokens.length).toBeGreaterThan(3);
  });
});
