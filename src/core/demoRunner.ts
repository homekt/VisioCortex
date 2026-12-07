/**
 * 程式名稱：demoRunner.ts
 * 生成日期：2026-12-05
 * 生成時間：21:15
 * 程式用途：提供各認知訓練模組「自動操作展示」共用排程器與確定性示範題組
 */

import { LETTER_SET, type LetterStimulus } from './audio';
import type { Locale } from './preferences';
import type { FlankerStimulus } from '../modules/flanker/engine';
import { getStroopColorLabel, type StroopStimulus } from '../modules/stroop/engine';

export const DEMO_TIME_SCALE = 1.6;

export class DemoScheduler {
  private runId = 0;
  private timers = new Set<number>();
  private rafs = new Set<number>();

  public beginRun(): number {
    this.cancelAll();
    this.runId += 1;
    return this.runId;
  }

  public isActive(token: number): boolean {
    return this.runId === token;
  }

  public schedule(token: number, delayMs: number, fn: () => void): void {
    if (!this.isActive(token)) return;
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      if (this.isActive(token)) {
        fn();
      }
    }, delayMs * DEMO_TIME_SCALE);
    this.timers.add(id);
  }

  public scheduleRaf(token: number, fn: (now: number) => void): void {
    if (!this.isActive(token)) return;
    const id = requestAnimationFrame((now) => {
      this.rafs.delete(id);
      if (this.isActive(token)) {
        fn(now);
      }
    });
    this.rafs.add(id);
  }

  public cancelAll(): void {
    this.runId += 1;
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers.clear();
    for (const id of this.rafs) {
      cancelAnimationFrame(id);
    }
    this.rafs.clear();
  }
}

export const STROOP_DEMO_TRIALS: readonly StroopStimulus[] = [
  { condition: 'incongruent', wordText: '紅', inkColor: 'blue' },
  { condition: 'incongruent', wordText: '藍', inkColor: 'green' },
  { condition: 'incongruent', wordText: '綠', inkColor: 'red' },
  { condition: 'neutral', wordText: 'XXXX', inkColor: 'yellow' },
  { condition: 'congruent', wordText: '紅', inkColor: 'red' },
];

export function getStroopDemoTrials(locale: Locale = 'zh-TW'): StroopStimulus[] {
  return [
    { condition: 'incongruent', wordText: getStroopColorLabel('red', locale), inkColor: 'blue' },
    { condition: 'incongruent', wordText: getStroopColorLabel('blue', locale), inkColor: 'green' },
    { condition: 'incongruent', wordText: getStroopColorLabel('green', locale), inkColor: 'red' },
    { condition: 'neutral', wordText: 'XXXX', inkColor: 'yellow' },
    { condition: 'congruent', wordText: getStroopColorLabel('red', locale), inkColor: 'red' },
  ];
}

export const FLANKER_DEMO_TRIALS: readonly FlankerStimulus[] = [
  { condition: 'congruent', stimulus: '>>>>>', expectedDirection: 'right' },
  { condition: 'incongruent', stimulus: '>><>>', expectedDirection: 'left' },
  { condition: 'neutral', stimulus: '--<--', expectedDirection: 'left' },
  { condition: 'incongruent', stimulus: '<<><<', expectedDirection: 'right' },
  { condition: 'congruent', stimulus: '<<<<<', expectedDirection: 'left' },
];

export interface DualNBackDemoStep {
  readonly position: number;
  readonly letter: LetterStimulus;
  readonly visualMatch: boolean;
  readonly audioMatch: boolean;
}

const DEMO_CELLS = [0, 2, 6, 8, 1, 3, 5, 7] as const;

export function buildDualNBackDemoSequence(nLevel: number): DualNBackDemoStep[] {
  const n = Math.max(1, Math.min(4, Math.floor(nLevel)));
  const total = n + 4;
  const steps: DualNBackDemoStep[] = [];

  for (let i = 0; i < n; i++) {
    steps.push({
      position: DEMO_CELLS[i % DEMO_CELLS.length]!,
      letter: LETTER_SET[i % LETTER_SET.length]!,
      visualMatch: false,
      audioMatch: false,
    });
  }

  const pickDifferentCell = (avoid: number, offset: number): number => {
    for (let k = 0; k < DEMO_CELLS.length; k++) {
      const cand = DEMO_CELLS[(offset + k) % DEMO_CELLS.length]!;
      if (cand !== avoid) return cand;
    }
    return DEMO_CELLS[0]!;
  };

  const pickDifferentLetter = (avoid: LetterStimulus, offset: number): LetterStimulus => {
    for (let k = 0; k < LETTER_SET.length; k++) {
      const cand = LETTER_SET[(offset + k) % LETTER_SET.length]!;
      if (cand !== avoid) return cand;
    }
    return LETTER_SET[0];
  };

  const patterns: readonly { visualMatch: boolean; audioMatch: boolean }[] = [
    { visualMatch: true, audioMatch: false },
    { visualMatch: false, audioMatch: true },
    { visualMatch: true, audioMatch: true },
    { visualMatch: false, audioMatch: false },
  ];

  for (let k = 0; k < 4; k++) {
    const idx = n + k;
    const ref = steps[idx - n]!;
    const pat = patterns[k]!;
    const position = pat.visualMatch ? ref.position : pickDifferentCell(ref.position, idx + 2);
    const letter = pat.audioMatch ? ref.letter : pickDifferentLetter(ref.letter, idx + 3);
    steps.push({
      position,
      letter,
      visualMatch: pat.visualMatch,
      audioMatch: pat.audioMatch,
    });
  }

  if (steps.length !== total) {
    throw new Error('Unexpected Dual N-Back demo sequence length');
  }

  return steps;
}
