/**
 * 程式名稱：View.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:28
 * 程式用途：依 Stitch Focus Arena 設計實作 SDMT 符號數字模態測驗介面，支援隨時暫停、放棄與返回主畫面
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FrameClock } from '../../core/clock';
import { DemoScheduler } from '../../core/demoRunner';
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
  computeSdmtMetrics,
  generateSdmtKey,
  pickNextSymbol,
  SDMT_DURATION_MS,
  SDMT_PRACTICE_COUNT,
  type SdmtKeyPair,
  type SdmtSymbolId,
} from './engine';

export interface SdmtViewProps {
  readonly onPhaseChange: (phase: SessionPhase) => void;
  readonly onSessionSaved?: () => void;
  readonly onReturnHome: () => void;
}

export const SdmtSymbolSvg: React.FC<{ readonly id: SdmtSymbolId; readonly sizeClass?: string }> = ({
  id,
  sizeClass = 'w-8 h-8',
}) => {
  return (
    <svg viewBox="0 0 40 40" className={`${sizeClass} text-brand-primary`} aria-hidden="true">
      {id === 'circle' && <circle cx={20} cy={20} r={13} fill="currentColor" />}
      {id === 'triangle' && <polygon points="20,6 34,33 6,33" fill="currentColor" />}
      {id === 'square' && <rect x={8} y={8} width={24} height={24} fill="currentColor" />}
      {id === 'diamond' && <polygon points="20,5 35,20 20,35 5,20" fill="currentColor" />}
      {id === 'cross' && (
        <path d="M16 6 H24 V16 H34 V24 H24 V34 H16 V24 H6 V16 H16 Z" fill="currentColor" />
      )}
      {id === 'star' && (
        <polygon
          points="20,5 24,15 35,15 26,22 29,33 20,26 11,33 14,22 5,15 16,15"
          fill="currentColor"
        />
      )}
      {id === 'hexagon' && (
        <polygon points="20,5 33,12 33,28 20,35 7,28 7,12" fill="currentColor" />
      )}
      {id === 'ring' && (
        <>
          <circle cx={20} cy={20} r={14} fill="none" stroke="currentColor" strokeWidth={4} />
          <circle cx={20} cy={20} r={5} fill="currentColor" />
        </>
      )}
      {id === 'chevron' && (
        <polyline
          points="8,28 20,10 32,28"
          fill="none"
          stroke="currentColor"
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {id === 'hourglass' && (
        <polygon points="8,7 32,7 20,20 32,33 8,33 20,20" fill="currentColor" />
      )}
      {id === 'crescent' && (
        <path d="M26 7 A13 13 0 1 0 26 33 A10 10 0 1 1 26 7 Z" fill="currentColor" />
      )}
      {id === 'trapezoid' && <polygon points="12,9 28,9 35,31 5,31" fill="currentColor" />}
    </svg>
  );
};

export const SdmtView: React.FC<SdmtViewProps> = ({
  onPhaseChange,
  onSessionSaved,
  onReturnHome,
}) => {
  const { t } = useI18n();
  const ms = t.modules.sdmt;
  const [phase, setPhase] = useState<SessionPhase>('IDLE');
  const [keyPairs, setKeyPairs] = useState<SdmtKeyPair[]>(() => generateSdmtKey());
  const [isPractice, setIsPractice] = useState(true);
  const [practiceDone, setPracticeDone] = useState(0);
  const [currentItem, setCurrentItem] = useState<SdmtKeyPair>(() => keyPairs[0]!);
  const [remainingMs, setRemainingMs] = useState(SDMT_DURATION_MS);
  const [lastSummary, setLastSummary] = useState<SessionRecord | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const [demoState, setDemoState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [demoCaption, setDemoCaption] = useState('');
  const [demoStepLabel, setDemoStepLabel] = useState('');
  const [demoItem, setDemoItem] = useState<SdmtKeyPair | null>(null);
  const [demoHighlightKeyDigit, setDemoHighlightKeyDigit] = useState<number | null>(null);
  const [demoPressedDigit, setDemoPressedDigit] = useState<number | null>(null);

  const smRef = useRef<SessionStateMachine | null>(null);
  const clockRef = useRef<FrameClock | null>(null);
  const inputRef = useRef<InputTracker | null>(null);
  const keyPairsRef = useRef<SdmtKeyPair[]>(keyPairs);
  const currentItemRef = useRef<SdmtKeyPair>(currentItem);
  const isPracticeRef = useRef(true);
  const practiceDoneRef = useRef(0);
  const trialsRef = useRef<TrialRecord[]>([]);
  const t0Ref = useRef<number>(0);
  const timedStartMsRef = useRef<number>(0);
  const finishedRef = useRef(false);
  const startedAtRef = useRef('');
  const demoSchedulerRef = useRef<DemoScheduler | null>(null);
  const demoStateRef = useRef<'idle' | 'playing' | 'done'>('idle');
  demoStateRef.current = demoState;

  keyPairsRef.current = keyPairs;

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
      clock.stopMonitoring();
      sm.dispose();
    };
  }, [onPhaseChange]);

  const finishSession = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const sm = smRef.current;
    const clock = clockRef.current;
    if (!sm || !clock) return;

    clock.stopMonitoring();
    if (clock.hadFrameDrop) sm.markFrameDrop();
    if (clock.hadVisibilityHidden) sm.markVisibilityHidden();

    const durationMs = sm.finish();
    const trials = trialsRef.current;
    const metrics = computeSdmtMetrics(trials);

    const record: SessionRecord = {
      sessionId: crypto.randomUUID(),
      moduleId: 'sdmt',
      variant: '90s_bijection',
      startedAt: startedAtRef.current,
      durationMs,
      inputProfile: computeInputProfile(trials),
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      primaryMetricName: 'correctCount',
      primaryMetricValue: metrics.correctCount,
      accuracy: metrics.accuracy,
      meanReactionTimeMs: metrics.meanReactionTimeMs,
      qualityFlags: sm.getQualityFlags(),
      metadata: {
        errorCount: metrics.errorCount,
        totalAttempted: metrics.totalAttempted,
      },
      trials,
    };

    await db.sessions.add(record);
    setLastSummary(record);
    setHistoryRefresh((c) => c + 1);
    onSessionSaved?.();
  }, [onSessionSaved]);

  useEffect(() => {
    if (phase !== 'RUNNING' || isPractice) return;
    const id = window.setInterval(() => {
      const sm = smRef.current;
      if (!sm) return;
      const elapsedTimed = sm.getDurationMs() - timedStartMsRef.current;
      const rem = Math.max(0, SDMT_DURATION_MS - elapsedTimed);
      setRemainingMs(rem);
      if (rem <= 0) {
        window.clearInterval(id);
        void finishSession();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, isPractice, finishSession]);

  const handlePauseToggle = useCallback(() => {
    const sm = smRef.current;
    const clock = clockRef.current;
    if (!sm || !clock) return;

    if (sm.getPhase() === 'RUNNING') {
      clock.stopMonitoring();
      sm.pause();
    } else if (sm.getPhase() === 'PAUSED') {
      clock.startMonitoring();
      sm.resume();
      t0Ref.current = performance.now();
    }
  }, []);

  const stopDemo = useCallback(() => {
    demoSchedulerRef.current?.cancelAll();
    setDemoState('idle');
    setDemoCaption('');
    setDemoStepLabel('');
    setDemoItem(null);
    setDemoHighlightKeyDigit(null);
    setDemoPressedDigit(null);
  }, []);

  const handleAbandon = useCallback(() => {
    stopDemo();
    finishedRef.current = true;
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    trialsRef.current = [];
    isPracticeRef.current = true;
    practiceDoneRef.current = 0;
    setIsPractice(true);
    setPracticeDone(0);
    setRemainingMs(SDMT_DURATION_MS);
    setLastSummary(null);
  }, [stopDemo]);

  const handleReturnHomeSafe = useCallback(() => {
    handleAbandon();
    onReturnHome();
  }, [handleAbandon, onReturnHome]);

  const startDemo = useCallback(() => {
    const scheduler = demoSchedulerRef.current;
    if (!scheduler) return;
    finishedRef.current = true;
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    setLastSummary(null);

    const token = scheduler.beginRun();
    const samplePairs = [
      keyPairsRef.current[1] ?? keyPairsRef.current[0]!,
      keyPairsRef.current[4] ?? keyPairsRef.current[0]!,
      keyPairsRef.current[7] ?? keyPairsRef.current[0]!,
      keyPairsRef.current[2] ?? keyPairsRef.current[0]!,
      keyPairsRef.current[6] ?? keyPairsRef.current[0]!,
    ];

    setDemoState('playing');
    setDemoItem(samplePairs[0]!);
    setDemoHighlightKeyDigit(null);
    setDemoPressedDigit(null);
    setDemoStepLabel(`1 / ${samplePairs.length}`);
    setDemoCaption(ms.demoRule);

    const stepMs = 1550;
    samplePairs.forEach((pair, idx) => {
      const base = idx * stepMs;
      scheduler.schedule(token, base, () => {
        setDemoItem(pair);
        setDemoHighlightKeyDigit(null);
        setDemoPressedDigit(null);
        setDemoStepLabel(`${idx + 1} / ${samplePairs.length}`);
        setDemoCaption(ms.demoObserve(idx + 1));
      });

      scheduler.schedule(token, base + 450, () => {
        setDemoHighlightKeyDigit(pair.digit);
        setDemoCaption(ms.demoLookup(pair.digit));
      });

      scheduler.schedule(token, base + 950, () => {
        setDemoPressedDigit(pair.digit);
        setDemoCaption(ms.demoPress(pair.digit));
      });
    });

    scheduler.schedule(token, samplePairs.length * stepMs, () => {
      setDemoPressedDigit(null);
      setDemoHighlightKeyDigit(null);
      setDemoState('done');
      setDemoCaption(ms.demoDone);
    });
  }, [ms]);

  const submitDigit = useCallback((digit: number, device: InputDevice) => {
    const sm = smRef.current;
    const input = inputRef.current;
    if (!sm || !input || sm.getPhase() !== 'RUNNING' || finishedRef.current) return;

    const scored = !isPracticeRef.current;
    const capture = input.captureResponse(device, t0Ref.current, scored);
    const target = currentItemRef.current;

    trialsRef.current.push({
      trialIndex: trialsRef.current.length,
      isScored: scored,
      condition: scored ? 'timed_90s' : 'practice',
      stimulus: target.symbolId,
      expectedResponse: String(target.digit),
      actualResponse: String(digit),
      isCorrect: digit === target.digit,
      inputDevice: device,
      reactionTimeMs: capture.reactionTimeMs,
      timestampOffsetMs: sm.getDurationMs(),
    });

    if (isPracticeRef.current) {
      const nextP = practiceDoneRef.current + 1;
      practiceDoneRef.current = nextP;
      setPracticeDone(nextP);
      if (nextP >= SDMT_PRACTICE_COUNT) {
        isPracticeRef.current = false;
        setIsPractice(false);
        timedStartMsRef.current = sm.getDurationMs();
        setRemainingMs(SDMT_DURATION_MS);
      }
    }

    const next = pickNextSymbol(keyPairsRef.current, target.symbolId);
    currentItemRef.current = next;
    setCurrentItem(next);
    t0Ref.current = performance.now();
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
      const match = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (match?.[1]) {
        e.preventDefault();
        submitDigit(Number(match[1]), 'keyboard');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePauseToggle, stopDemo, submitDigit]);

  const handleStart = (e: React.PointerEvent<HTMLButtonElement>): void => {
    stopDemo();
    const sm = smRef.current;
    const clock = clockRef.current;
    const input = inputRef.current;
    if (!sm || !clock || !input) return;

    input.reset();
    input.recordControlInteraction(classifyPointerEvent(e));
    clock.resetQualityFlags();
    finishedRef.current = false;

    const newKey = generateSdmtKey();
    keyPairsRef.current = newKey;
    setKeyPairs(newKey);
    const first = pickNextSymbol(newKey, null);
    currentItemRef.current = first;
    setCurrentItem(first);

    isPracticeRef.current = true;
    practiceDoneRef.current = 0;
    setIsPractice(true);
    setPracticeDone(0);
    setRemainingMs(SDMT_DURATION_MS);
    trialsRef.current = [];
    setLastSummary(null);
    startedAtRef.current = new Date().toISOString();

    clock.startMonitoring();
    sm.startRunning();
    t0Ref.current = performance.now();
  };

  return (
    <section data-auto-demo-layout={demoState === 'playing' ? 'playing' : undefined} aria-label={ms.sectionAria} className="max-w-5xl mx-auto space-y-5">
      <SessionControlBar
        moduleTitle={ms.controlTitle}
        variantBadge={ms.badge}
        phase={phase}
        onReturnHome={handleReturnHomeSafe}
        onPauseToggle={handlePauseToggle}
        onAbandon={handleAbandon}
        onStartDemo={startDemo}
        isDemo={demoState !== 'idle'}
        onStopDemo={stopDemo}
        statusItems={
          isPractice
            ? [
                {
                  label: ms.statusPractice,
                  value: `${practiceDone + 1} / ${SDMT_PRACTICE_COUNT}`,
                  tone: 'accent',
                },
              ]
            : [
                {
                  label: ms.statusRemaining,
                  value: `${(remainingMs / 1000).toFixed(1)}s`,
                  tone: 'primary',
                },
              ]
        }
        rightSlot={
          <button
            type="button"
            onPointerDown={handleStart}
            className="btn-tactile min-h-12 px-5 rounded-xl bg-brand-primary text-white font-semibold text-sm hover:opacity-95"
          >
            {t.common.startTest}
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
          moduleTitle={ms.controlTitle}
          onResume={handlePauseToggle}
          onAbandon={handleAbandon}
          onReturnHome={handleReturnHomeSafe}
        />

        {phase !== 'PAUSED' && phase !== 'SUMMARY' && (
          <>
            <div className="grid grid-cols-9 gap-1 sm:gap-2 p-2.5 sm:p-3 rounded-2xl bg-[#f2f4f7] border border-[#c4c6cf]/60">
              {keyPairs.map((pair) => {
                const isKeyHighlight =
                  demoState !== 'idle' && demoHighlightKeyDigit === pair.digit;
                return (
                  <div
                    key={pair.digit}
                    className={`rounded-xl border p-1.5 flex flex-col items-center gap-1 transition-transform ${
                      isKeyHighlight
                        ? 'bg-[#ffdcbd] border-[#ea580c] ring-2 ring-[#ea580c] scale-105'
                        : 'bg-white border-[#c4c6cf]/60'
                    }`}
                  >
                    <SdmtSymbolSvg id={pair.symbolId} sizeClass="w-6 h-6 sm:w-8 sm:h-8" />
                    <span className="text-xs sm:text-sm font-bold text-[#191c1e] tabular-nums">
                      {pair.digit}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="h-40 rounded-2xl border border-[#c4c6cf]/60 bg-[#f7f9fc] flex flex-col items-center justify-center gap-2">
              {phase === 'RUNNING' ? (
                <>
                  <SdmtSymbolSvg id={currentItem.symbolId} sizeClass="w-16 h-16" />
                  <span className="text-xs text-[#74777f]">{ms.runningPrompt}</span>
                </>
              ) : demoState !== 'idle' && demoItem ? (
                <>
                  <SdmtSymbolSvg id={demoItem.symbolId} sizeClass="w-16 h-16" />
                  <span className="text-xs font-semibold text-[#43655a]">
                    {ms.demoPrompt}
                  </span>
                </>
              ) : (
                <span className="text-sm text-[#43474e] px-4 text-center">
                  {ms.idleHint}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                const isDemoPressed = demoState !== 'idle' && demoPressedDigit === d;
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={phase !== 'RUNNING'}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      submitDigit(d, classifyPointerEvent(e));
                    }}
                    className={`btn-tactile min-h-12 rounded-xl border font-bold text-lg tabular-nums disabled:opacity-40 ${
                      isDemoPressed
                        ? '!opacity-100 bg-brand-secondary text-white border-brand-secondary ring-4 ring-[#c5ebdd] scale-105'
                        : 'bg-[#f2f4f7] hover:bg-[#e6e8eb] border-[#c4c6cf] text-brand-primary'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {phase === 'SUMMARY' && lastSummary && (
          <SessionSummaryCard
            qualityFlags={lastSummary.qualityFlags}
            onRestart={handleStart}
            onReturnHome={handleReturnHomeSafe}
            metrics={[
              {
                label: ms.summaryCorrectTitle,
                value: ms.summaryCorrect(lastSummary.primaryMetricValue),
                accent: 'primary',
              },
              {
                label: ms.summaryAccuracy,
                value:
                  lastSummary.accuracy !== null
                    ? `${(lastSummary.accuracy * 100).toFixed(1)}%`
                    : 'N/A',
                accent: 'success',
              },
              {
                label: ms.summaryErrors,
                value: ms.summaryErrorUnit(Number(lastSummary.metadata.errorCount ?? 0)),
                accent: Number(lastSummary.metadata.errorCount ?? 0) > 0 ? 'danger' : 'neutral',
              },
              {
                label: ms.summaryInput,
                value: lastSummary.inputProfile,
              },
            ]}
          />
        )}
      </AutoDemoStage>

      <ModuleInfoAndHistory
        moduleId="sdmt"
        phase={phase}
        refreshTrigger={historyRefresh}
        onHistoryChanged={onSessionSaved}
      />
    </section>
  );
};
