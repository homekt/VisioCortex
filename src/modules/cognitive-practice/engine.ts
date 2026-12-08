import type { TrialRecord } from '../../core/types';

export const PRACTICE_IDS = ['change-detection', 'go-no-go', 'task-switch'] as const;
export type PracticeId = typeof PRACTICE_IDS[number];
type Answer = 'same' | 'changed' | 'go' | 'left' | 'right';
export interface PracticeTrial {
  readonly expected: Answer | null;
  readonly condition: string;
  readonly first?: readonly number[];
  readonly second?: readonly number[];
  readonly digit?: number;
  readonly rule?: 'parity' | 'magnitude';
  readonly warmup?: boolean;
}

export function isPracticeId(id: string): id is PracticeId {
  return PRACTICE_IDS.some((practiceId) => practiceId === id);
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export function makeTrials(id: PracticeId, rng = Math.random): PracticeTrial[] {
  if (id === 'change-detection') {
    return shuffle(Array.from({ length: 24 }, (_, index) => index < 12), rng).map((changed) => {
      const palette = shuffle([0, 1, 2, 3, 4, 5, 6], rng);
      const first = palette.slice(0, 4);
      const second = [...first];
      if (changed) second[Math.floor(rng() * first.length)] = palette[4]!;
      return { expected: changed ? 'changed' : 'same', condition: changed ? 'changed' : 'same', first, second };
    });
  }

  if (id === 'go-no-go') {
    return shuffle(Array.from({ length: 32 }, (_, index) => index < 24), rng).map((go) => ({
      expected: go ? 'go' : null, condition: go ? 'go' : 'no-go',
    }));
  }

  // Each of the four rule transitions occurs eight times. The initial trial establishes the rule.
  let rule: 'parity' | 'magnitude' = rng() < 0.5 ? 'parity' : 'magnitude';
  const repeatsByRun = Array.from({ length: 17 }, () => 0);
  for (let i = 0; i < 8; i += 1) {
    repeatsByRun[2 * Math.floor(rng() * 9)]! += 1;
    repeatsByRun[1 + 2 * Math.floor(rng() * 8)]! += 1;
  }
  let previousDigit = 0;
  const nextTrial = (condition: string, warmup = false): PracticeTrial => {
    const digits = [1, 2, 3, 4, 6, 7, 8, 9].filter((value) => value !== previousDigit);
    const digit = digits[Math.floor(rng() * digits.length)]!;
    previousDigit = digit;
    const left = rule === 'parity' ? digit % 2 === 1 : digit < 5;
    return { expected: left ? 'left' : 'right', condition, digit, rule, warmup };
  };

  const trials = [nextTrial('warmup', true)];
  repeatsByRun.forEach((repeats, index) => {
    if (index > 0) {
      rule = rule === 'parity' ? 'magnitude' : 'parity';
      trials.push(nextTrial('switch'));
    }
    for (let repetition = 0; repetition < repeats; repetition += 1) {
      trials.push(nextTrial('repeat'));
    }
  });
  return trials;
}

export function scoreTrials(trials: readonly TrialRecord[]) {
  const scored = trials.filter((trial) => trial.isScored);
  const accuracy = scored.filter((trial) => trial.isCorrect).length / scored.length;
  const mean = (condition?: string) => {
    const times = scored.flatMap((trial) => trial.isCorrect && trial.reactionTimeMs !== null &&
      (condition === undefined || condition === trial.condition) ? [trial.reactionTimeMs] : []);
    return times.length ? times.reduce((sum, value) => sum + value, 0) / times.length : null;
  };
  const repeat = mean('repeat');
  const switched = mean('switch');
  return {
    accuracy,
    meanReactionTimeMs: mean(),
    hits: scored.filter((trial) => ['changed', 'go'].includes(trial.condition) && trial.isCorrect).length,
    omissions: scored.filter((trial) => trial.condition === 'go' && !trial.isCorrect).length,
    falseAlarms: scored.filter((trial) =>
      (trial.condition === 'same' && trial.actualResponse === 'changed') ||
      (trial.condition === 'no-go' && trial.actualResponse !== null)).length,
    switchCostMs: repeat === null || switched === null ? null : switched - repeat,
  };
}
