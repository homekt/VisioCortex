import { describe, expect, it } from 'vitest';
import type { TrialRecord } from '../../core/types';
import { makeTrials, scoreTrials } from './engine';

describe('cognitive practice trials', () => {
  it('changes one object when required and balances same and changed conditions', () => {
    const trials = makeTrials('change-detection');
    expect(trials.filter((trial) => trial.expected === 'changed')).toHaveLength(12);
    for (const { first, second, expected } of trials) {
      expect(first?.filter((value, index) => value !== second?.[index])).toHaveLength(expected === 'changed' ? 1 : 0);
    }
  });

  it('balances each rule transition and keeps the first trial out of scoring', () => {
    const trials = makeTrials('task-switch');
    expect(trials[0]?.warmup).toBe(true);
    for (const rule of ['parity', 'magnitude']) {
      for (const condition of ['repeat', 'switch']) {
        expect(trials.filter((trial) => trial.rule === rule && trial.condition === condition)).toHaveLength(8);
      }
    }
    trials.slice(1).forEach((trial, index) => {
      expect(trial.condition).toBe(trial.rule === trials[index]?.rule ? 'repeat' : 'switch');
    });
  });

  it('counts go omissions and no-go false alarms independently', () => {
    expect(makeTrials('go-no-go').filter((trial) => trial.expected === null)).toHaveLength(8);
    const makeRecord = (condition: string, actualResponse: string | null, isCorrect: boolean): TrialRecord => ({
      trialIndex: 0, isScored: true, condition, stimulus: '', expectedResponse: '',
      actualResponse, isCorrect, inputDevice: null, reactionTimeMs: null, timestampOffsetMs: 0,
    });
    expect(scoreTrials([
      makeRecord('go', 'go', true),
      makeRecord('go', null, false),
      makeRecord('no-go', null, true),
      makeRecord('no-go', 'go', false),
    ])).toMatchObject({ accuracy: 0.5, hits: 1, omissions: 1, falseAlarms: 1, switchCostMs: null });
  });
});
