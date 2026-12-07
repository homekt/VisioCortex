/**
 * 程式名稱：View.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:28
 * 程式用途：依 Stitch Focus Arena 設計實作側翼任務介面，支援隨時暫停、放棄與返回主畫面
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FrameClock } from '../../core/clock';
import { DemoScheduler, FLANKER_DEMO_TRIALS } from '../../core/demoRunner';
import { classifyPointerEvent, computeInputProfile, InputTracker } from '../../core/input';
import { SessionStateMachine } from '../../core/stateMachine';
import type { InputDevice, SessionPhase, SessionRecord, TrialRecord } from '../../core/types';
import { useI18n } from '../../i18n/context';
import { db } from '../../storage/db';
import { AutoDemoBanner, AutoDemoStage } from '../../ui/AutoDemoBanner';
import { ModuleInfoAndHistory } from '../../ui/ModuleInfoAndHistory';
import { PauseOverlay } from '../../ui/PauseOverlay';
import { SessionControlBar } from '../../ui/SessionControlBar';
import { SessionSummaryCard } from '../../ui/SessionSummaryCard';
import {
  computeFlankerMetrics,
  FLANKER_FIXATION_MS,
  FLANKER_ITI_MS,
  FLANKER_RESPONSE_WINDOW_MS,
  FLANKER_STIMULUS_MS,
  generateFlankerTrials,
  type FlankerDirection,
  type FlankerStimulus,
} from './engine';

export interface FlankerViewProps {
  readonly onPhaseChange: (phase: SessionPhase) => void;
  readonly onSessionSaved?: () => void;
  readonly onReturnHome: () => void;
}

type StageDisplay = 'IDLE' | 'FIXATION' | 'STIMULUS' | 'BLANK' | 'ITI';

export const FlankerView: React.FC<FlankerViewProps> = ({
  onPhaseChange,
  onSessionSaved,
  onReturnHome,
}) => {
  const { t } = useI18n();
  const mf = t.modules.flanker;
  const [phase, setPhase] = useState<SessionPhase>('IDLE');
  const [stage, setStage] = useState<StageDisplay>('IDLE');
  const [stimuli, setStimuli] = useState<FlankerStimulus[]>([]);
  const [trialIdx, setTrialIdx] = useState(0);
  const [lastSummary, setLastSummary] = useState<SessionRecord | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const [demoState, setDemoState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [demoCaption, setDemoCaption] = useState('');
  const [demoStepLabel, setDemoStepLabel] = useState('');
  const [demoStim, setDemoStim] = useState<FlankerStimulus | null>(null);
  const [demoStage, setDemoStage] = useState<'FIXATION' | 'STIMULUS' | 'FEEDBACK'>('FIXATION');
  const [demoPressedDir, setDemoPressedDir] = useState<FlankerDirection | null>(null);

  const smRef = useRef<SessionStateMachine | null>(null);
  const clockRef = useRef<FrameClock | null>(null);
  const inputRef = useRef<InputTracker | null>(null);
  const stimuliRef = useRef<FlankerStimulus[]>([]);
  const trialsRef = useRef<TrialRecord[]>([]);
  const trialIdxRef = useRef(0);
  const t0Ref = useRef<number | null>(null);
  const awaitingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const rafFlashRef = useRef<number | null>(null);
  const startedAtRef = useRef('');
  const demoSchedulerRef = useRef<DemoScheduler | null>(null);
  const demoStateRef = useRef<'idle' | 'playing' | 'done'>('idle');
  demoStateRef.current = demoState;

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafFlashRef.current !== null) {
      cancelAnimationFrame(rafFlashRef.current);
      rafFlashRef.current = null;
    }
    awaitingRef.current = false;
  }, []);

  useEffect(() => {
    const sm = new SessionStateMachine();
    const clock = new FrameClock();
    const input = new InputTracker();
    const demoScheduler = new DemoScheduler();
    smRef.current = sm;
    clockRef.current = clock;
    inputRef.current = input;
    demoSchedulerRef.current = demoScheduler;

    const unsub = sm.subscribe((p) => {
      setPhase(p);
      onPhaseChange(p);
    });

    return () => {
      unsub();
      demoScheduler.cancelAll();
      clearTimers();
      clock.stopMonitoring();
      sm.dispose();
    };
  }, [clearTimers, onPhaseChange]);

  const finishSession = useCallback(async () => {
    const sm = smRef.current;
    const clock = clockRef.current;
    if (!sm || !clock) return;

    clock.stopMonitoring();
    if (clock.hadFrameDrop) sm.markFrameDrop();
    if (clock.hadVisibilityHidden) sm.markVisibilityHidden();

    const durationMs = sm.finish();
    const trials = trialsRef.current;
    const metrics = computeFlankerMetrics(trials);

    const record: SessionRecord = {
      sessionId: crypto.randomUUID(),
      moduleId: 'flanker',
      variant: 'balanced_60',
      startedAt: startedAtRef.current,
      durationMs,
      inputProfile: computeInputProfile(trials),
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      primaryMetricName: 'flankerEffectMs',
      primaryMetricValue: metrics.flankerEffectMs,
      accuracy: metrics.accuracy,
      meanReactionTimeMs: metrics.meanReactionTimeMs,
      qualityFlags: sm.getQualityFlags(),
      metadata: {
        congruentMeanRtMs: metrics.congruentMeanRtMs,
        incongruentMeanRtMs: metrics.incongruentMeanRtMs,
      },
      trials,
    };

    await db.sessions.add(record);
    setStage('IDLE');
    setLastSummary(record);
    setHistoryRefresh((c) => c + 1);
    onSessionSaved?.();
  }, [onSessionSaved]);

  const runTrial = useCallback(
    (idx: number) => {
      const sm = smRef.current;
      const clock = clockRef.current;
      if (!sm || !clock || sm.getPhase() !== 'RUNNING') return;

      if (idx >= stimuliRef.current.length) {
        void finishSession();
        return;
      }

      trialIdxRef.current = idx;
      setTrialIdx(idx);
      setStage('FIXATION');
      awaitingRef.current = false;

      timerRef.current = window.setTimeout(() => {
        if (smRef.current?.getPhase() !== 'RUNNING') return;

        const targetFrames = clock.msToFrames(FLANKER_STIMULUS_MS);
        clock.scheduleFrame((t0) => {
          if (smRef.current?.getPhase() !== 'RUNNING') return;
          t0Ref.current = t0;
          setStage('STIMULUS');
          awaitingRef.current = true;

          let frameCount = 0;
          const countFrames = (): void => {
            if (smRef.current?.getPhase() !== 'RUNNING') return;
            frameCount += 1;
            if (frameCount >= targetFrames) {
              if (awaitingRef.current) {
                setStage('BLANK');
              }
            } else {
              rafFlashRef.current = requestAnimationFrame(countFrames);
            }
          };
          rafFlashRef.current = requestAnimationFrame(countFrames);

          timerRef.current = window.setTimeout(() => {
            if (!awaitingRef.current || smRef.current?.getPhase() !== 'RUNNING') return;
            awaitingRef.current = false;
            const stim = stimuliRef.current[idx]!;
            trialsRef.current.push({
              trialIndex: idx,
              isScored: true,
              condition: stim.condition,
              stimulus: stim.stimulus,
              expectedResponse: stim.expectedDirection,
              actualResponse: null,
              isCorrect: false,
              inputDevice: null,
              reactionTimeMs: null,
              timestampOffsetMs: sm.getDurationMs(),
            });
            setStage('ITI');
            timerRef.current = window.setTimeout(() => runTrial(idx + 1), FLANKER_ITI_MS);
          }, FLANKER_RESPONSE_WINDOW_MS);
        });
      }, FLANKER_FIXATION_MS);
    },
    [finishSession],
  );

  const handlePauseToggle = useCallback(() => {
    const sm = smRef.current;
    const clock = clockRef.current;
    if (!sm || !clock) return;

    if (sm.getPhase() === 'RUNNING') {
      clearTimers();
      clock.stopMonitoring();
      sm.pause();
    } else if (sm.getPhase() === 'PAUSED') {
      clock.startMonitoring();
      sm.resume();
      runTrial(trialIdxRef.current);
    }
  }, [clearTimers, runTrial]);

  const stopDemo = useCallback(() => {
    demoSchedulerRef.current?.cancelAll();
    setDemoState('idle');
    setDemoCaption('');
    setDemoStepLabel('');
    setDemoStim(null);
    setDemoStage('FIXATION');
    setDemoPressedDir(null);
  }, []);

  const handleAbandon = useCallback(() => {
    stopDemo();
    clearTimers();
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    stimuliRef.current = [];
    trialsRef.current = [];
    setStimuli([]);
    setTrialIdx(0);
    setStage('IDLE');
    setLastSummary(null);
  }, [clearTimers, stopDemo]);

  const handleReturnHomeSafe = useCallback(() => {
    handleAbandon();
    onReturnHome();
  }, [handleAbandon, onReturnHome]);

  const startDemo = useCallback(() => {
    const scheduler = demoSchedulerRef.current;
    if (!scheduler) return;
    clearTimers();
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    setLastSummary(null);

    const token = scheduler.beginRun();
    const total = FLANKER_DEMO_TRIALS.length;
    setDemoState('playing');
    setDemoStim(null);
    setDemoStage('FIXATION');
    setDemoPressedDir(null);
    setDemoStepLabel(`1 / ${total}`);
    setDemoCaption(mf.demoRule);

    const trialDuration = 1750;
    FLANKER_DEMO_TRIALS.forEach((stim, idx) => {
      const base = idx * trialDuration;
      const dirLabel = stim.expectedDirection === 'left' ? mf.leftLabel : mf.rightLabel;

      scheduler.schedule(token, base, () => {
        setDemoStim(stim);
        setDemoStage('FIXATION');
        setDemoPressedDir(null);
        setDemoStepLabel(`${idx + 1} / ${total}`);
        setDemoCaption(mf.demoFixation(idx + 1));
      });

      scheduler.schedule(token, base + 300, () => {
        setDemoStage('STIMULUS');
        if (stim.condition === 'incongruent') {
          setDemoCaption(mf.demoIncongruent(stim.stimulus, dirLabel));
        } else if (stim.condition === 'neutral') {
          setDemoCaption(mf.demoNeutral(stim.stimulus, dirLabel));
        } else {
          setDemoCaption(mf.demoCongruent(stim.stimulus, dirLabel));
        }
      });

      scheduler.schedule(token, base + 1050, () => {
        setDemoStage('FEEDBACK');
        setDemoPressedDir(stim.expectedDirection);
      });
    });

    scheduler.schedule(token, total * trialDuration, () => {
      setDemoPressedDir(null);
      setDemoState('done');
      setDemoCaption(mf.demoDone);
    });
  }, [clearTimers, mf]);

  const submitDirection = useCallback(
    (dir: FlankerDirection, device: InputDevice) => {
      const sm = smRef.current;
      const input = inputRef.current;
      if (!sm || !input || sm.getPhase() !== 'RUNNING' || !awaitingRef.current) return;

      const capture = input.captureResponse(device, t0Ref.current, true);
      awaitingRef.current = false;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (rafFlashRef.current !== null) cancelAnimationFrame(rafFlashRef.current);

      const idx = trialIdxRef.current;
      const stim = stimuliRef.current[idx]!;
      trialsRef.current.push({
        trialIndex: idx,
        isScored: true,
        condition: stim.condition,
        stimulus: stim.stimulus,
        expectedResponse: stim.expectedDirection,
        actualResponse: dir,
        isCorrect: dir === stim.expectedDirection,
        inputDevice: device,
        reactionTimeMs: capture.reactionTimeMs,
        timestampOffsetMs: sm.getDurationMs(),
      });

      setStage('ITI');
      timerRef.current = window.setTimeout(() => runTrial(idx + 1), FLANKER_ITI_MS);
    },
    [runTrial],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') {
        if (demoStateRef.current !== 'idle') {
          e.preventDefault();
          stopDemo();
          return;
        }
        const cur = smRef.current?.getPhase();
        if (cur === 'RUNNING' || cur === 'PAUSED') {
          e.preventDefault();
          handlePauseToggle();
          return;
        }
      }
      if (smRef.current?.getPhase() !== 'RUNNING') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyF') {
        e.preventDefault();
        submitDirection('left', 'keyboard');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyJ') {
        e.preventDefault();
        submitDirection('right', 'keyboard');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePauseToggle, stopDemo, submitDirection]);

  const handleStart = async (e: React.PointerEvent<HTMLButtonElement>): Promise<void> => {
    stopDemo();
    const sm = smRef.current;
    const clock = clockRef.current;
    const input = inputRef.current;
    if (!sm || !clock || !input) return;

    clearTimers();
    input.reset();
    input.recordControlInteraction(classifyPointerEvent(e));
    clock.resetQualityFlags();
    await clock.calibrate(8);

    const list = generateFlankerTrials();
    stimuliRef.current = list;
    setStimuli(list);
    trialsRef.current = [];
    setLastSummary(null);
    startedAtRef.current = new Date().toISOString();

    clock.startMonitoring();
    sm.startRunning();
    runTrial(0);
  };

  const currentStim = stimuli[trialIdx];

  return (
    <section data-auto-demo-layout={demoState === 'playing' ? 'playing' : undefined} aria-label={mf.sectionAria} className="max-w-5xl mx-auto space-y-5">
      <SessionControlBar
        moduleTitle={mf.controlTitle}
        variantBadge={mf.badge}
        phase={phase}
        onReturnHome={handleReturnHomeSafe}
        onPauseToggle={handlePauseToggle}
        onAbandon={handleAbandon}
        onStartDemo={startDemo}
        isDemo={demoState !== 'idle'}
        onStopDemo={stopDemo}
        statusItems={[
          { label: mf.statusProgress, value: `${trialIdx + 1} / ${stimuli.length}`, tone: 'primary' },
          { label: mf.statusFlash, value: '200ms', tone: 'neutral' },
        ]}
        rightSlot={
          <button
            type="button"
            onPointerDown={(e) => {
              void handleStart(e);
            }}
            className="btn-tactile min-h-12 px-5 rounded-xl bg-brand-primary text-white font-semibold text-sm hover:opacity-95"
          >
            {mf.startBtn}
          </button>
        }
      />

      <AutoDemoBanner
        visible={demoState !== 'idle'}
        isFinished={demoState === 'done'}
        caption={demoCaption}
        stepLabel={demoStepLabel}
        onReplay={startDemo}
        onStop={stopDemo}
      />

      <AutoDemoStage playing={demoState === 'playing'} className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-5 sm:p-8 shadow-studio space-y-5">
        <PauseOverlay
          visible={phase === 'PAUSED'}
          moduleTitle={mf.controlTitle}
          onResume={handlePauseToggle}
          onAbandon={handleAbandon}
          onReturnHome={handleReturnHomeSafe}
        />

        {phase !== 'PAUSED' && phase !== 'SUMMARY' && (
          <>
            <div className="h-56 rounded-2xl border border-[#c4c6cf]/60 bg-[#f7f9fc] flex flex-col items-center justify-center gap-3 select-none">
              {phase !== 'RUNNING' && demoState === 'idle' && (
                <p className="text-[#43474e] text-sm px-4 text-center">
                  {mf.idleHint}
                </p>
              )}
              {((phase === 'RUNNING' && stage === 'FIXATION') ||
                (demoState !== 'idle' && demoStage === 'FIXATION')) && (
                <span className="text-4xl font-bold text-[#74777f]">+</span>
              )}
              {phase === 'RUNNING' && stage === 'STIMULUS' && currentStim && (
                <span className="text-5xl sm:text-6xl font-mono font-black tracking-widest text-brand-primary">
                  {currentStim.stimulus}
                </span>
              )}
              {phase === 'RUNNING' && (stage === 'BLANK' || stage === 'ITI') && (
                <span className="text-sm text-[#74777f]">{mf.respondPrompt}</span>
              )}
              {demoState !== 'idle' && demoStage !== 'FIXATION' && demoStim && (
                <>
                  <div className="text-5xl sm:text-6xl font-mono font-black tracking-widest flex items-center">
                    <span className="text-[#74777f]">{demoStim.stimulus.slice(0, 2)}</span>
                    <span className="text-[#ea580c] dark:text-[#fbbf24] underline decoration-2 underline-offset-8 px-1">
                      {demoStim.stimulus[2]}
                    </span>
                    <span className="text-[#74777f]">{demoStim.stimulus.slice(3)}</span>
                  </div>
                  {demoStage === 'FEEDBACK' && (
                    <span className="px-3 py-1 rounded-full bg-[#c5ebdd] text-[#002019] text-xs font-bold">
                      {mf.demoFeedbackOk}
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                disabled={phase !== 'RUNNING'}
                onPointerDown={(e) => {
                  e.preventDefault();
                  submitDirection('left', classifyPointerEvent(e));
                }}
                className={`btn-tactile min-h-16 rounded-xl border font-bold text-xl disabled:opacity-40 ${
                  demoState !== 'idle' && demoPressedDir === 'left'
                    ? '!opacity-100 bg-brand-secondary text-white border-brand-secondary ring-4 ring-[#c5ebdd]'
                    : 'bg-[#f2f4f7] hover:bg-[#e6e8eb] border-[#c4c6cf] text-brand-primary'
                }`}
              >
                {demoState !== 'idle' && demoPressedDir === 'left'
                  ? `✓ ${mf.leftLabel}`
                  : mf.leftLabel}
              </button>
              <button
                type="button"
                disabled={phase !== 'RUNNING'}
                onPointerDown={(e) => {
                  e.preventDefault();
                  submitDirection('right', classifyPointerEvent(e));
                }}
                className={`btn-tactile min-h-16 rounded-xl border font-bold text-xl disabled:opacity-40 ${
                  demoState !== 'idle' && demoPressedDir === 'right'
                    ? '!opacity-100 bg-brand-secondary text-white border-brand-secondary ring-4 ring-[#c5ebdd]'
                    : 'bg-[#f2f4f7] hover:bg-[#e6e8eb] border-[#c4c6cf] text-brand-primary'
                }`}
              >
                {demoState !== 'idle' && demoPressedDir === 'right'
                  ? `✓ ${mf.rightLabel}`
                  : mf.rightLabel}
              </button>
            </div>
          </>
        )}

        {phase === 'SUMMARY' && lastSummary && (
          <SessionSummaryCard
            qualityFlags={lastSummary.qualityFlags}
            onRestart={(e) => {
              void handleStart(e);
            }}
            onReturnHome={handleReturnHomeSafe}
            metrics={[
              {
                label: mf.summaryEffect,
                value: Number.isNaN(lastSummary.primaryMetricValue)
                  ? t.common.naInsufficient
                  : `${lastSummary.primaryMetricValue >= 0 ? '+' : ''}${lastSummary.primaryMetricValue.toFixed(1)} ms`,
                accent: 'primary',
              },
              {
                label: mf.summaryAccuracy,
                value:
                  lastSummary.accuracy !== null
                    ? `${Math.round(lastSummary.accuracy * 100)}%`
                    : 'N/A',
                accent: 'success',
              },
              {
                label: mf.summaryMeanRt,
                value:
                  lastSummary.meanReactionTimeMs !== null
                    ? `${Math.round(lastSummary.meanReactionTimeMs)} ms`
                    : t.common.naInsufficient,
              },
              {
                label: mf.summaryInput,
                value: lastSummary.inputProfile,
              },
            ]}
          />
        )}
      </AutoDemoStage>

      <ModuleInfoAndHistory
        moduleId="flanker"
        phase={phase}
        refreshTrigger={historyRefresh}
        onHistoryChanged={onSessionSaved}
      />
    </section>
  );
};
