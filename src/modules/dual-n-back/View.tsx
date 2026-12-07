/**
 * 程式名稱：View.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:31
 * 程式用途：依 Stitch Focus Arena 設計實作 Dual N-Back 訓練介面，支援隨時暫停、放棄與返回主畫面
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from '../../core/audio';
import { FrameClock } from '../../core/clock';
import {
  buildDualNBackDemoSequence,
  DemoScheduler,
  type DualNBackDemoStep,
} from '../../core/demoRunner';
import { classifyPointerEvent, computeInputProfile, InputTracker } from '../../core/input';
import { SessionStateMachine } from '../../core/stateMachine';
import type { InputDevice, SessionPhase, SessionRecord } from '../../core/types';
import { useI18n } from '../../i18n/context';
import { db } from '../../storage/db';
import { AutoDemoBanner, AutoDemoStage } from '../../ui/AutoDemoBanner';
import { ModuleInfoAndHistory } from '../../ui/ModuleInfoAndHistory';
import { PauseOverlay } from '../../ui/PauseOverlay';
import { SessionControlBar } from '../../ui/SessionControlBar';
import { SessionSummaryCard } from '../../ui/SessionSummaryCard';
import {
  evaluateDualNBack,
  generateDualNBackSequence,
  toDualNBackTrialRecords,
  type DualNBackEvaluation,
  type DualNBackStimulus,
  type DualNBackTrialInput,
} from './engine';

export interface DualNBackViewProps {
  readonly onPhaseChange: (phase: SessionPhase) => void;
  readonly onSessionSaved?: () => void;
  readonly onReturnHome: () => void;
}

export const DualNBackView: React.FC<DualNBackViewProps> = ({
  onPhaseChange,
  onSessionSaved,
  onReturnHome,
}) => {
  const { t } = useI18n();
  const md = t.modules.dualNBack;
  const [nLevel, setNLevel] = useState(2);
  const [paceMs, setPaceMs] = useState(2500);
  const [phase, setPhase] = useState<SessionPhase>('IDLE');
  const [sequence, setSequence] = useState<DualNBackStimulus[]>([]);
  const [stepIdx, setStepIdx] = useState(-1);
  const [activePosition, setActivePosition] = useState<number | null>(null);
  const [activeLetter, setActiveLetter] = useState<string>('');
  const [visualPressedUi, setVisualPressedUi] = useState(false);
  const [audioPressedUi, setAudioPressedUi] = useState(false);
  const [lastSummary, setLastSummary] = useState<{
    record: SessionRecord;
    evalResult: DualNBackEvaluation;
  } | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const [demoState, setDemoState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [demoCaption, setDemoCaption] = useState('');
  const [demoStepLabel, setDemoStepLabel] = useState('');
  const [demoSteps, setDemoSteps] = useState<DualNBackDemoStep[]>([]);
  const [demoStepIdx, setDemoStepIdx] = useState(-1);
  const [demoActivePos, setDemoActivePos] = useState<number | null>(null);
  const [demoActiveLetter, setDemoActiveLetter] = useState('');
  const [demoVisualPressed, setDemoVisualPressed] = useState(false);
  const [demoAudioPressed, setDemoAudioPressed] = useState(false);

  const smRef = useRef<SessionStateMachine | null>(null);
  const clockRef = useRef<FrameClock | null>(null);
  const inputRef = useRef<InputTracker | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const demoSchedulerRef = useRef<DemoScheduler | null>(null);
  const demoStateRef = useRef<'idle' | 'playing' | 'done'>('idle');
  demoStateRef.current = demoState;

  const seqRef = useRef<DualNBackStimulus[]>([]);
  const stepIdxRef = useRef(-1);
  const visualPressedRef = useRef(false);
  const audioPressedRef = useRef(false);
  const stepDeviceRef = useRef<InputDevice | null>(null);
  const stepRtRef = useRef<number | null>(null);
  const stepT0Ref = useRef<number | null>(null);
  const resultsRef = useRef<DualNBackTrialInput[]>([]);
  const timerRef = useRef<number | null>(null);
  const flashOffTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef('');
  const paceMsRef = useRef(paceMs);
  const nLevelRef = useRef(nLevel);
  const abortedRef = useRef(false);

  paceMsRef.current = paceMs;
  nLevelRef.current = nLevel;

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (flashOffTimerRef.current !== null) {
      window.clearTimeout(flashOffTimerRef.current);
      flashOffTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const sm = new SessionStateMachine();
    const clock = new FrameClock();
    const input = new InputTracker();
    const audio = new AudioEngine();
    const demoScheduler = new DemoScheduler();
    smRef.current = sm;
    clockRef.current = clock;
    inputRef.current = input;
    audioRef.current = audio;
    demoSchedulerRef.current = demoScheduler;

    const unsub = sm.subscribe((p) => {
      setPhase(p);
      onPhaseChange(p);
    });

    return () => {
      unsub();
      abortedRef.current = true;
      demoScheduler.cancelAll();
      clearTimers();
      clock.stopMonitoring();
      sm.dispose();
    };
  }, [clearTimers, onPhaseChange]);

  const commitCurrentTrial = useCallback((idx: number) => {
    const stim = seqRef.current[idx];
    const sm = smRef.current;
    if (!stim || !sm) return;

    resultsRef.current.push({
      trialIndex: idx,
      isScored: stim.isScored,
      visualExpected: stim.visualExpected,
      visualPressed: visualPressedRef.current,
      audioExpected: stim.audioExpected,
      audioPressed: audioPressedRef.current,
      inputDevice: stepDeviceRef.current,
      reactionTimeMs: stepRtRef.current,
      timestampOffsetMs: sm.getDurationMs(),
      stimulusLabel: `pos${stim.position}_${stim.letter}`,
    });
  }, []);

  const finishSession = useCallback(async () => {
    const sm = smRef.current;
    const clock = clockRef.current;
    const audio = audioRef.current;
    if (!sm || !clock) return;

    clock.stopMonitoring();
    if (clock.hadFrameDrop) sm.markFrameDrop();
    if (clock.hadVisibilityHidden) sm.markVisibilityHidden();
    if (audio?.hadAudioFallback) sm.markAudioFallback();

    const durationMs = sm.finish();
    const evalResult = evaluateDualNBack(resultsRef.current, nLevelRef.current);
    const trialRecords = toDualNBackTrialRecords(resultsRef.current);
    const scoredRts = trialRecords
      .filter((t) => t.isScored && t.reactionTimeMs !== null)
      .map((t) => t.reactionTimeMs as number);

    const record: SessionRecord = {
      sessionId: crypto.randomUUID(),
      moduleId: 'dual-n-back',
      variant: `N${nLevelRef.current}`,
      startedAt: startedAtRef.current,
      durationMs,
      inputProfile: computeInputProfile(trialRecords),
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      primaryMetricName: 'accuracy',
      primaryMetricValue: evalResult.accuracy,
      accuracy: evalResult.accuracy,
      meanReactionTimeMs:
        scoredRts.length > 0
          ? scoredRts.reduce((a, b) => a + b, 0) / scoredRts.length
          : null,
      qualityFlags: sm.getQualityFlags(),
      metadata: {
        nLevel: nLevelRef.current,
        nextN: evalResult.nextN,
        visualScore: evalResult.visualScore,
        audioScore: evalResult.audioScore,
        hitsV: evalResult.hitsV,
        missesV: evalResult.missesV,
        falseAlarmsV: evalResult.falseAlarmsV,
        hitsA: evalResult.hitsA,
        missesA: evalResult.missesA,
        falseAlarmsA: evalResult.falseAlarmsA,
      },
      trials: trialRecords,
    };

    await db.sessions.add(record);
    setActivePosition(null);
    setActiveLetter('');
    setLastSummary({ record, evalResult });
    setNLevel(evalResult.nextN);
    setHistoryRefresh((c) => c + 1);
    onSessionSaved?.();
  }, [onSessionSaved]);

  const advanceStep = useCallback(
    (idx: number) => {
      const sm = smRef.current;
      const clock = clockRef.current;
      const audio = audioRef.current;
      if (!sm || !clock || sm.getPhase() !== 'RUNNING') return;

      if (idx >= seqRef.current.length) {
        void finishSession();
        return;
      }

      const stim = seqRef.current[idx]!;
      stepIdxRef.current = idx;
      setStepIdx(idx);
      visualPressedRef.current = false;
      audioPressedRef.current = false;
      stepDeviceRef.current = null;
      stepRtRef.current = null;
      setVisualPressedUi(false);
      setAudioPressedUi(false);

      clock.scheduleFrame((t0) => {
        if (smRef.current?.getPhase() !== 'RUNNING') return;
        stepT0Ref.current = t0;
        setActivePosition(stim.position);
        setActiveLetter(stim.letter);
        audio?.playLetter(stim.letter);

        const flashDuration = Math.min(500, Math.floor(paceMsRef.current * 0.45));
        flashOffTimerRef.current = window.setTimeout(() => {
          setActivePosition(null);
        }, flashDuration);

        timerRef.current = window.setTimeout(() => {
          if (smRef.current?.getPhase() !== 'RUNNING') return;
          commitCurrentTrial(idx);
          advanceStep(idx + 1);
        }, paceMsRef.current);
      });
    },
    [commitCurrentTrial, finishSession],
  );

  const handlePauseToggle = useCallback(() => {
    const sm = smRef.current;
    const clock = clockRef.current;
    if (!sm || !clock) return;

    if (sm.getPhase() === 'RUNNING') {
      clearTimers();
      setActivePosition(null);
      clock.stopMonitoring();
      sm.pause();
    } else if (sm.getPhase() === 'PAUSED') {
      clock.startMonitoring();
      sm.resume();
      advanceStep(Math.max(0, stepIdxRef.current));
    }
  }, [advanceStep, clearTimers]);

  const stopDemo = useCallback(() => {
    demoSchedulerRef.current?.cancelAll();
    setDemoState('idle');
    setDemoCaption('');
    setDemoStepLabel('');
    setDemoSteps([]);
    setDemoStepIdx(-1);
    setDemoActivePos(null);
    setDemoActiveLetter('');
    setDemoVisualPressed(false);
    setDemoAudioPressed(false);
  }, []);

  const handleAbandon = useCallback(() => {
    stopDemo();
    abortedRef.current = true;
    clearTimers();
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    seqRef.current = [];
    resultsRef.current = [];
    stepIdxRef.current = -1;
    setSequence([]);
    setStepIdx(-1);
    setActivePosition(null);
    setActiveLetter('');
    setVisualPressedUi(false);
    setAudioPressedUi(false);
    setLastSummary(null);
  }, [clearTimers, stopDemo]);

  const handleReturnHomeSafe = useCallback(() => {
    handleAbandon();
    onReturnHome();
  }, [handleAbandon, onReturnHome]);

  const startDemo = useCallback(() => {
    const scheduler = demoSchedulerRef.current;
    if (!scheduler) return;
    abortedRef.current = true;
    clearTimers();
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    setLastSummary(null);

    const n = Math.max(1, Math.min(4, nLevelRef.current));
    const steps = buildDualNBackDemoSequence(n);
    const token = scheduler.beginRun();

    const audio = audioRef.current;
    try {
      audio?.unlock();
      void audio?.preloadLetters(`${import.meta.env.BASE_URL}audio/letters`).catch(() => undefined);
    } catch {
      // Safe no-op if audio blocked
    }

    setDemoState('playing');
    setDemoSteps(steps);
    setDemoStepIdx(-1);
    setDemoActivePos(null);
    setDemoActiveLetter('');
    setDemoVisualPressed(false);
    setDemoAudioPressed(false);
    setDemoStepLabel(`1 / ${steps.length}`);
    setDemoCaption(md.demoRule(n));

    const stepMs = 1900;
    steps.forEach((step, idx) => {
      const base = idx * stepMs;
      scheduler.schedule(token, base, () => {
        setDemoStepIdx(idx);
        setDemoActivePos(step.position);
        setDemoActiveLetter(step.letter);
        setDemoVisualPressed(false);
        setDemoAudioPressed(false);
        setDemoStepLabel(`${idx + 1} / ${steps.length}`);
        try {
          audioRef.current?.playLetter(step.letter);
        } catch {
          // Safe no-op in headless/muted environments
        }

        if (idx < n) {
          setDemoCaption(md.demoWarmup(idx + 1, n, step.letter));
        } else {
          const refIdx = idx - n + 1;
          setDemoCaption(md.demoCompare(idx + 1, step.letter, n, refIdx));
        }
      });

      scheduler.schedule(token, base + 700, () => {
        setDemoActivePos(null);
      });

      if (idx >= n) {
        scheduler.schedule(token, base + 750, () => {
          setDemoVisualPressed(step.visualMatch);
          setDemoAudioPressed(step.audioMatch);
          const refIdx = idx - n + 1;
          if (step.visualMatch && step.audioMatch) {
            setDemoCaption(md.demoDualMatch(step.letter, refIdx));
          } else if (step.visualMatch) {
            setDemoCaption(md.demoVisualMatch(refIdx));
          } else if (step.audioMatch) {
            setDemoCaption(md.demoAudioMatch(step.letter, refIdx));
          } else {
            setDemoCaption(md.demoNoMatch(refIdx));
          }
        });
      }
    });

    scheduler.schedule(token, steps.length * stepMs, () => {
      setDemoActivePos(null);
      setDemoVisualPressed(false);
      setDemoAudioPressed(false);
      setDemoState('done');
      setDemoCaption(md.demoDone);
    });
  }, [clearTimers, md]);

  const registerMatchPress = useCallback((channel: 'visual' | 'audio', device: InputDevice) => {
    const sm = smRef.current;
    const input = inputRef.current;
    const idx = stepIdxRef.current;
    const stim = seqRef.current[idx];
    if (!sm || !input || !stim || sm.getPhase() !== 'RUNNING') return;

    const cap = input.captureResponse(device, stepT0Ref.current, stim.isScored);
    stepDeviceRef.current = device;
    if (stepRtRef.current === null && cap.reactionTimeMs !== null) {
      stepRtRef.current = cap.reactionTimeMs;
    }

    if (channel === 'visual') {
      visualPressedRef.current = true;
      setVisualPressedUi(true);
    } else {
      audioPressedRef.current = true;
      setAudioPressedUi(true);
    }
  }, []);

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
      if (e.code === 'KeyA') {
        e.preventDefault();
        registerMatchPress('visual', 'keyboard');
      } else if (e.code === 'KeyL') {
        e.preventDefault();
        registerMatchPress('audio', 'keyboard');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePauseToggle, registerMatchPress, stopDemo]);

  const handleStart = (e: React.PointerEvent<HTMLButtonElement>): void => {
    stopDemo();
    const sm = smRef.current;
    const clock = clockRef.current;
    const input = inputRef.current;
    const audio = audioRef.current;
    if (!sm || !clock || !input || !audio) return;

    clearTimers();
    abortedRef.current = false;
    input.reset();
    input.recordControlInteraction(classifyPointerEvent(e));
    clock.resetQualityFlags();
    audio.resetFallbackFlag();
    audio.unlock();

    const seq = generateDualNBackSequence(nLevel);
    seqRef.current = seq;
    setSequence(seq);
    resultsRef.current = [];
    setLastSummary(null);
    startedAtRef.current = new Date().toISOString();

    const lettersBase = `${import.meta.env.BASE_URL}audio/letters`;
    void audio.preloadLetters(lettersBase).then(() => {
      if (abortedRef.current) return;
      if (sm.getPhase() !== 'IDLE' && sm.getPhase() !== 'SUMMARY') return;
      clock.startMonitoring();
      sm.startRunning();
      advanceStep(0);
    });
  };

  const currentStim = sequence[stepIdx];

  return (
    <section data-auto-demo-layout={demoState === 'playing' ? 'playing' : undefined} aria-label={md.sectionAria} className="max-w-5xl mx-auto space-y-5">
      <SessionControlBar
        moduleTitle={md.controlTitle}
        variantBadge={`N = ${nLevel}`}
        phase={phase}
        onReturnHome={handleReturnHomeSafe}
        onPauseToggle={handlePauseToggle}
        onAbandon={handleAbandon}
        onStartDemo={startDemo}
        isDemo={demoState !== 'idle'}
        onStopDemo={stopDemo}
        statusItems={[
          {
            label: md.statusTrial,
            value: currentStim?.isScored ? md.statusScored : md.statusWarmup,
            tone: currentStim?.isScored ? 'primary' : 'accent',
          },
          { label: md.statusProgress, value: `${Math.max(0, stepIdx + 1)} / ${sequence.length}`, tone: 'neutral' },
        ]}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={md.nSelectAria}
              data-testid="dnb-n-select"
              value={nLevel}
              onChange={(e) => {
                stopDemo();
                setNLevel(Number(e.target.value));
              }}
              className="min-h-12 px-3 rounded-xl border border-[#c4c6cf] bg-[#f7f9fc] text-sm font-semibold"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <option key={n} value={n}>
                  N = {n}
                </option>
              ))}
            </select>
            <select
              aria-label={md.paceAria}
              data-testid="dnb-pace"
              value={paceMs}
              onChange={(e) => setPaceMs(Number(e.target.value))}
              className="min-h-12 px-3 rounded-xl border border-[#c4c6cf] bg-[#f7f9fc] text-sm font-semibold"
            >
              <option value={2500}>{md.paceStandard}</option>
              <option value={1200}>{md.paceCompact}</option>
              <option value={400}>{md.paceFast}</option>
            </select>
            <button
              type="button"
              data-testid="dnb-start"
              onPointerDown={handleStart}
              className="btn-tactile min-h-12 px-5 rounded-xl bg-brand-primary text-white font-semibold text-sm hover:opacity-95"
            >
              {t.common.startTraining}
            </button>
          </div>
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
          moduleTitle={md.controlTitle}
          onResume={handlePauseToggle}
          onAbandon={handleAbandon}
          onReturnHome={handleReturnHomeSafe}
        />

        {phase !== 'PAUSED' && phase !== 'SUMMARY' && (
          <>
            {demoState !== 'idle' && demoSteps.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {demoSteps.map((s, idx) => {
                  const isCurrent = idx === demoStepIdx;
                  const demoN = Math.max(1, Math.min(4, nLevel));
                  const isRef = demoStepIdx >= demoN && idx === demoStepIdx - demoN;
                  return (
                    <div
                      key={idx}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-mono tabular-nums ${
                        isCurrent
                          ? 'bg-brand-primary text-white border-brand-primary font-bold'
                          : isRef
                            ? 'bg-[#ffdcbd] text-[#191c1e] border-[#ea580c] font-bold'
                            : idx <= demoStepIdx
                              ? 'bg-[#f2f4f7] text-[#43474e] border-[#c4c6cf]'
                              : 'bg-white text-[#94a3b8] border-[#e0e3e6]'
                      }`}
                    >
                      #{idx + 1} {idx <= demoStepIdx ? s.letter : '?'}
                      {isRef ? ` ${md.nBackAgoTag}` : ''}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="max-w-xs mx-auto grid grid-cols-3 gap-2.5 select-none">
              {Array.from({ length: 9 }, (_, cell) => {
                const isCenter = cell === 4;
                const isActive =
                  (phase === 'RUNNING' && activePosition === cell) ||
                  (demoState !== 'idle' && demoActivePos === cell);
                return (
                  <div
                    key={cell}
                    className={`aspect-square rounded-xl border flex items-center justify-center text-2xl font-bold transition-colors ${
                      isCenter
                        ? 'bg-[#f2f4f7] border-[#e0e3e6] text-[#74777f]'
                        : isActive
                          ? 'bg-brand-primary border-brand-primary text-white shadow-studio'
                          : 'bg-[#f7f9fc] border-[#c4c6cf]/80'
                    }`}
                  >
                    {isCenter ? '+' : ''}
                  </div>
                );
              })}
            </div>

            <div className="text-center text-xs font-medium text-[#74777f] h-5">
              {phase === 'RUNNING' && activeLetter
                ? md.voiceStimulus(activeLetter)
                : demoState !== 'idle' && demoActiveLetter
                  ? md.demoVoiceStimulus(demoActiveLetter)
                  : md.idlePrompt(nLevel)}
            </div>

            <div className="grid grid-cols-2 gap-3 max-w-xl mx-auto">
              <button
                type="button"
                data-testid="dnb-btn-visual"
                disabled={phase !== 'RUNNING'}
                onPointerDown={(e) => {
                  e.preventDefault();
                  registerMatchPress('visual', classifyPointerEvent(e));
                }}
                className={`btn-tactile min-h-14 rounded-xl border font-bold text-sm sm:text-base disabled:opacity-40 ${
                  visualPressedUi || (demoState !== 'idle' && demoVisualPressed)
                    ? '!opacity-100 bg-brand-primary text-white border-brand-primary ring-2 ring-[#93c5fd]'
                    : 'bg-[#f2f4f7] hover:bg-[#e6e8eb] text-[#191c1e] border-[#c4c6cf]'
                }`}
              >
                {demoState !== 'idle' && demoVisualPressed
                  ? `✓ ${md.btnVisual}`
                  : md.btnVisual}
              </button>
              <button
                type="button"
                data-testid="dnb-btn-audio"
                disabled={phase !== 'RUNNING'}
                onPointerDown={(e) => {
                  e.preventDefault();
                  registerMatchPress('audio', classifyPointerEvent(e));
                }}
                className={`btn-tactile min-h-14 rounded-xl border font-bold text-sm sm:text-base disabled:opacity-40 ${
                  audioPressedUi || (demoState !== 'idle' && demoAudioPressed)
                    ? '!opacity-100 bg-brand-secondary text-white border-brand-secondary ring-2 ring-[#c5ebdd]'
                    : 'bg-[#f2f4f7] hover:bg-[#e6e8eb] text-[#191c1e] border-[#c4c6cf]'
                }`}
              >
                {demoState !== 'idle' && demoAudioPressed
                  ? `✓ ${md.btnAudio}`
                  : md.btnAudio}
              </button>
            </div>
          </>
        )}

        {phase === 'SUMMARY' && lastSummary && (
          <SessionSummaryCard
            testId="dnb-summary"
            qualityFlags={lastSummary.record.qualityFlags}
            onRestart={handleStart}
            onReturnHome={handleReturnHomeSafe}
            metrics={[
              {
                label: md.summaryAccuracy,
                value: `${(lastSummary.evalResult.accuracy * 100).toFixed(1)}%`,
                accent: 'primary',
              },
              {
                label: md.summaryBreakdown,
                value: `${(lastSummary.evalResult.visualScore * 100).toFixed(0)}% / ${(lastSummary.evalResult.audioScore * 100).toFixed(0)}%`,
              },
              {
                label: md.summaryNextN,
                value: `N = ${lastSummary.evalResult.nextN}`,
                accent: 'success',
              },
              {
                label: md.summaryInput,
                value: lastSummary.record.inputProfile,
              },
            ]}
          />
        )}
      </AutoDemoStage>

      <ModuleInfoAndHistory
        moduleId="dual-n-back"
        phase={phase}
        refreshTrigger={historyRefresh}
        onHistoryChanged={onSessionSaved}
      />
    </section>
  );
};
