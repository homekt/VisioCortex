/**
 * 程式名稱：View.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:31
 * 程式用途：依 Stitch Focus Arena 設計實作科西積木點擊測驗介面，支援隨時暫停、放棄與返回主畫面
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FrameClock } from '../../core/clock';
import { DemoScheduler } from '../../core/demoRunner';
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
  CORSI_BLOCK_SIDE_RATIO,
  CorsiSessionEngine,
  generateCorsiSequence,
  transformCorsiBoard,
  type CorsiBlockCoord,
  type CorsiDirection,
} from './engine';

export interface CorsiViewProps {
  readonly onPhaseChange: (phase: SessionPhase) => void;
  readonly onSessionSaved?: () => void;
  readonly onReturnHome: () => void;
}

const BOARD_SIZE = 500;

export const CorsiView: React.FC<CorsiViewProps> = ({
  onPhaseChange,
  onSessionSaved,
  onReturnHome,
}) => {
  const { t } = useI18n();
  const mc = t.modules.corsi;
  const [direction, setDirection] = useState<CorsiDirection>('forward');
  const [phase, setPhase] = useState<SessionPhase>('IDLE');
  const [blocks, setBlocks] = useState<CorsiBlockCoord[]>(() => transformCorsiBoard(0, false));
  const [litBlockId, setLitBlockId] = useState<number | null>(null);
  const [subStage, setSubStage] = useState<'SHOWING' | 'INPUT' | 'FEEDBACK'>('SHOWING');
  const [currentLength, setCurrentLength] = useState(3);
  const [trialInLength, setTrialInLength] = useState<1 | 2>(1);
  const [userTaps, setUserTaps] = useState<number[]>([]);
  const [feedbackText, setFeedbackText] = useState('');
  const [lastSummary, setLastSummary] = useState<SessionRecord | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const [demoState, setDemoState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [demoCaption, setDemoCaption] = useState('');
  const [demoStepLabel, setDemoStepLabel] = useState('');
  const [demoLitBlockId, setDemoLitBlockId] = useState<number | null>(null);
  const [demoTaps, setDemoTaps] = useState<number[]>([]);

  const smRef = useRef<SessionStateMachine | null>(null);
  const clockRef = useRef<FrameClock | null>(null);
  const inputRef = useRef<InputTracker | null>(null);
  const engineRef = useRef<CorsiSessionEngine | null>(null);
  const seqRef = useRef<number[]>([]);
  const tapsRef = useRef<number[]>([]);
  const t0Ref = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef('');
  const subStageRef = useRef(subStage);
  subStageRef.current = subStage;
  const demoSchedulerRef = useRef<DemoScheduler | null>(null);
  const demoStateRef = useRef<'idle' | 'playing' | 'done'>('idle');
  demoStateRef.current = demoState;

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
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

  const animateExistingSequence = useCallback((seq: number[]) => {
    tapsRef.current = [];
    setUserTaps([]);
    setSubStage('SHOWING');
    setFeedbackText('');

    let step = 0;
    const showNext = (): void => {
      if (smRef.current?.getPhase() !== 'RUNNING') return;
      if (step >= seq.length) {
        setLitBlockId(null);
        setSubStage('INPUT');
        t0Ref.current = performance.now();
        return;
      }
      setLitBlockId(seq[step]!);
      timerRef.current = window.setTimeout(() => {
        setLitBlockId(null);
        step += 1;
        timerRef.current = window.setTimeout(showNext, 250);
      }, 650);
    };

    timerRef.current = window.setTimeout(showNext, 400);
  }, []);

  const playSequence = useCallback(
    (length: number, trialNum: 1 | 2) => {
      const seq = generateCorsiSequence(length);
      seqRef.current = seq;
      setCurrentLength(length);
      setTrialInLength(trialNum);
      animateExistingSequence(seq);
    },
    [animateExistingSequence],
  );

  const handlePauseToggle = useCallback(() => {
    const sm = smRef.current;
    const clock = clockRef.current;
    const eng = engineRef.current;
    if (!sm || !clock) return;

    if (sm.getPhase() === 'RUNNING') {
      clearTimers();
      setLitBlockId(null);
      clock.stopMonitoring();
      sm.pause();
    } else if (sm.getPhase() === 'PAUSED') {
      clock.startMonitoring();
      sm.resume();
      if (subStageRef.current === 'SHOWING') {
        animateExistingSequence(seqRef.current);
      } else if (subStageRef.current === 'FEEDBACK' && eng) {
        if (eng.isTerminated()) {
          playSequence(eng.getCurrentLength(), eng.getTrialInLength());
        } else {
          playSequence(eng.getCurrentLength(), eng.getTrialInLength());
        }
      } else {
        t0Ref.current = performance.now();
      }
    }
  }, [animateExistingSequence, clearTimers, playSequence]);

  const stopDemo = useCallback(() => {
    demoSchedulerRef.current?.cancelAll();
    setDemoState('idle');
    setDemoCaption('');
    setDemoStepLabel('');
    setDemoLitBlockId(null);
    setDemoTaps([]);
  }, []);

  const handleAbandon = useCallback(() => {
    stopDemo();
    clearTimers();
    setLitBlockId(null);
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    engineRef.current = null;
    seqRef.current = [];
    tapsRef.current = [];
    setUserTaps([]);
    setFeedbackText('');
    setLastSummary(null);
  }, [clearTimers, stopDemo]);

  const handleReturnHomeSafe = useCallback(() => {
    handleAbandon();
    onReturnHome();
  }, [handleAbandon, onReturnHome]);

  const startDemo = useCallback(() => {
    const scheduler = demoSchedulerRef.current;
    if (!scheduler || blocks.length < 3) return;
    clearTimers();
    setLitBlockId(null);
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    setLastSummary(null);

    const token = scheduler.beginRun();
    const seqIds = [blocks[0]!.id, blocks[4 % blocks.length]!.id, blocks[7 % blocks.length]!.id];
    const recallIds = direction === 'forward' ? seqIds : [...seqIds].reverse();

    setDemoState('playing');
    setDemoLitBlockId(null);
    setDemoTaps([]);
    setDemoStepLabel(mc.demoObserveLabel(1, 3));
    setDemoCaption(mc.demoObserveIntro(direction === 'forward' ? mc.optionForward : mc.optionBackward));

    seqIds.forEach((id, idx) => {
      const base = 300 + idx * 900;
      scheduler.schedule(token, base, () => {
        setDemoLitBlockId(id);
        setDemoStepLabel(mc.demoObserveLabel(idx + 1, seqIds.length));
        setDemoCaption(mc.demoFlashStep(idx + 1));
      });
      scheduler.schedule(token, base + 650, () => {
        setDemoLitBlockId(null);
      });
    });

    const recallStart = 300 + seqIds.length * 900 + 200;
    scheduler.schedule(token, recallStart, () => {
      setDemoStepLabel(mc.demoRecallLabel(0, recallIds.length));
      setDemoCaption(
        direction === 'forward' ? mc.demoRecallForwardIntro : mc.demoRecallBackwardIntro,
      );
    });

    recallIds.forEach((id, idx) => {
      scheduler.schedule(token, recallStart + 450 + idx * 550, () => {
        setDemoTaps((prev) => [...prev, id]);
        setDemoStepLabel(mc.demoRecallLabel(idx + 1, recallIds.length));
        setDemoCaption(
          direction === 'forward' ? mc.demoTapForward(idx + 1) : mc.demoTapBackward(idx + 1),
        );
      });
    });

    scheduler.schedule(token, recallStart + 450 + recallIds.length * 550 + 400, () => {
      setDemoState('done');
      setDemoCaption(mc.demoDone);
    });
  }, [blocks, clearTimers, direction, mc]);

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
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePauseToggle, stopDemo]);

  const handleStart = (e: React.PointerEvent<HTMLButtonElement>): void => {
    stopDemo();
    const sm = smRef.current;
    const clock = clockRef.current;
    const input = inputRef.current;
    if (!sm || !clock || !input) return;

    clearTimers();
    input.reset();
    input.recordControlInteraction(classifyPointerEvent(e));
    clock.resetQualityFlags();

    const rotations: (0 | 90 | 180 | 270)[] = [0, 90, 180, 270];
    const rot = rotations[Math.floor(Math.random() * rotations.length)]!;
    const flip = Math.random() < 0.5;
    setBlocks(transformCorsiBoard(rot, flip));

    const eng = new CorsiSessionEngine(direction);
    engineRef.current = eng;
    setLastSummary(null);
    startedAtRef.current = new Date().toISOString();

    clock.startMonitoring();
    sm.startRunning();
    playSequence(3, 1);
  };

  const handleBlockTap = async (blockId: number, device: InputDevice): Promise<void> => {
    const sm = smRef.current;
    const clock = clockRef.current;
    const input = inputRef.current;
    const eng = engineRef.current;
    if (!sm || !clock || !input || !eng || sm.getPhase() !== 'RUNNING' || subStage !== 'INPUT') {
      return;
    }

    if (tapsRef.current.includes(blockId)) return;
    const nextTaps = [...tapsRef.current, blockId];
    tapsRef.current = nextTaps;
    setUserTaps(nextTaps);

    if (nextTaps.length < seqRef.current.length) return;

    const cap = input.captureResponse(device, t0Ref.current, true);
    const res = eng.submitTrial(
      seqRef.current,
      nextTaps,
      device,
      cap.reactionTimeMs ?? 0,
      sm.getDurationMs(),
    );

    setSubStage('FEEDBACK');
    setFeedbackText(res.isCorrect ? mc.feedbackCorrect : mc.feedbackWrong);

    if (res.terminated) {
      timerRef.current = window.setTimeout(async () => {
        if (smRef.current?.getPhase() !== 'RUNNING') return;
        clock.stopMonitoring();
        if (clock.hadFrameDrop) sm.markFrameDrop();
        if (clock.hadVisibilityHidden) sm.markVisibilityHidden();

        const durationMs = sm.finish();
        const trials = eng.getTrials();
        const correctCount = trials.filter((t) => t.isCorrect).length;
        const rts = trials
          .map((t) => t.reactionTimeMs)
          .filter((v): v is number => v !== null);

        const record: SessionRecord = {
          sessionId: crypto.randomUUID(),
          moduleId: 'corsi',
          variant: direction,
          startedAt: startedAtRef.current,
          durationMs,
          inputProfile: computeInputProfile(trials),
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          primaryMetricName: 'corsiSpan',
          primaryMetricValue: eng.getCorsiSpan(),
          accuracy: trials.length > 0 ? correctCount / trials.length : 0,
          meanReactionTimeMs:
            rts.length > 0 ? rts.reduce((a, b) => a + b, 0) / rts.length : null,
          qualityFlags: sm.getQualityFlags(),
          metadata: {
            totalScore: eng.getTotalScore(),
            direction,
          },
          trials,
        };
        await db.sessions.add(record);
        setLastSummary(record);
        setHistoryRefresh((c) => c + 1);
        onSessionSaved?.();
      }, 900);
    } else {
      timerRef.current = window.setTimeout(() => {
        if (smRef.current?.getPhase() !== 'RUNNING') return;
        playSequence(res.nextLength, res.nextTrial);
      }, 900);
    }
  };

  const sidePx = BOARD_SIZE * CORSI_BLOCK_SIDE_RATIO;
  const stageText =
    subStage === 'SHOWING'
      ? mc.stageShowing
      : subStage === 'INPUT'
        ? mc.stageInput(userTaps.length, currentLength)
        : feedbackText;

  return (
    <section data-auto-demo-layout={demoState === 'playing' ? 'playing' : undefined} aria-label={mc.sectionAria} className="max-w-5xl mx-auto space-y-5">
      <SessionControlBar
        moduleTitle={mc.controlTitle}
        variantBadge={direction === 'forward' ? mc.badgeForward : mc.badgeBackward}
        phase={phase}
        onReturnHome={handleReturnHomeSafe}
        onPauseToggle={handlePauseToggle}
        onAbandon={handleAbandon}
        onStartDemo={startDemo}
        isDemo={demoState !== 'idle'}
        onStopDemo={stopDemo}
        statusItems={[
          { label: mc.statusLength, value: `L=${currentLength} (${trialInLength}/2)`, tone: 'primary' },
          { label: mc.statusState, value: stageText, tone: 'accent' },
        ]}
        rightSlot={
          <div className="flex items-center gap-2">
            <select
              aria-label={mc.directionAria}
              value={direction}
              onChange={(e) => {
                stopDemo();
                setDirection(e.target.value as CorsiDirection);
              }}
              className="min-h-12 px-3 rounded-xl border border-[#c4c6cf] bg-[#f7f9fc] text-sm font-semibold"
            >
              <option value="forward">{mc.optionForward}</option>
              <option value="backward">{mc.optionBackward}</option>
            </select>
            <button
              type="button"
              onPointerDown={handleStart}
              className="btn-tactile min-h-12 px-5 rounded-xl bg-brand-primary text-white font-semibold text-sm hover:opacity-95"
            >
              {t.common.startTest}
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

      <AutoDemoStage playing={demoState === 'playing'} className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-5 sm:p-8 shadow-studio space-y-4">
        <PauseOverlay
          visible={phase === 'PAUSED'}
          moduleTitle={mc.controlTitle}
          onResume={handlePauseToggle}
          onAbandon={handleAbandon}
          onReturnHome={handleReturnHomeSafe}
        />

        {phase !== 'PAUSED' && phase !== 'SUMMARY' && (
          <div className="space-y-3">
            <div className="max-w-md mx-auto border border-[#c4c6cf]/70 rounded-2xl bg-[#f7f9fc] overflow-hidden select-none">
              <svg viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`} className="w-full h-auto block touch-none">
                {blocks.map((b) => {
                  const isLit =
                    litBlockId === b.id || (demoState !== 'idle' && demoLitBlockId === b.id);
                  const activeTaps = demoState !== 'idle' ? demoTaps : userTaps;
                  const tapOrder = activeTaps.indexOf(b.id);
                  const isTapped = tapOrder !== -1;
                  const x = b.cx * BOARD_SIZE - sidePx / 2;
                  const y = b.cy * BOARD_SIZE - sidePx / 2;

                  return (
                    <g
                      key={b.id}
                      className={subStage === 'INPUT' && phase === 'RUNNING' ? 'cursor-pointer' : 'cursor-default'}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        void handleBlockTap(b.id, classifyPointerEvent(e));
                      }}
                    >
                      <rect
                        x={x}
                        y={y}
                        width={sidePx}
                        height={sidePx}
                        rx={8}
                        fill={isLit ? '#FDBA74' : isTapped ? '#43655A' : '#022448'}
                        stroke="#191C1E"
                        strokeWidth={2}
                      />
                      {isTapped && (
                        <text
                          x={b.cx * BOARD_SIZE}
                          y={b.cy * BOARD_SIZE}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={18}
                          fontWeight={700}
                          fill="#FFFFFF"
                        >
                          {tapOrder + 1}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
            <p className="text-center text-xs text-[#74777f]">
              {direction === 'forward' ? mc.hintForward : mc.hintBackward}
            </p>
          </div>
        )}

        {phase === 'SUMMARY' && lastSummary && (
          <SessionSummaryCard
            qualityFlags={lastSummary.qualityFlags}
            onRestart={handleStart}
            onReturnHome={handleReturnHomeSafe}
            metrics={[
              {
                label: mc.summarySpan,
                value: mc.summarySpanValue(lastSummary.primaryMetricValue),
                accent: 'primary',
              },
              {
                label: mc.summaryTotalScore,
                value: String(lastSummary.metadata.totalScore ?? 0),
                accent: 'success',
              },
              {
                label: mc.summaryAccuracy,
                value:
                  lastSummary.accuracy !== null
                    ? `${Math.round(lastSummary.accuracy * 100)}%`
                    : 'N/A',
              },
              {
                label: mc.summaryInput,
                value: lastSummary.inputProfile,
              },
            ]}
          />
        )}
      </AutoDemoStage>

      <ModuleInfoAndHistory
        moduleId="corsi"
        phase={phase}
        refreshTrigger={historyRefresh}
        onHistoryChanged={onSessionSaved}
      />
    </section>
  );
};
