/**
 * 程式名稱：View.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:55
 * 程式用途：實作舒爾特方格（NxN 標準網格與五種 Voronoi 變體圖型）互動介面、即時預覽與控制列
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FrameClock } from '../../core/clock';
import { DemoScheduler } from '../../core/demoRunner';
import { classifyPointerEvent, computeInputProfile, InputTracker } from '../../core/input';
import { SessionStateMachine } from '../../core/stateMachine';
import type { InputDevice, SessionPhase, SessionRecord } from '../../core/types';
import { useI18n } from '../../i18n/context';
import { db } from '../../storage/db';
import { AutoDemoBanner, AutoDemoStage } from '../../ui/AutoDemoBanner';
import { ModuleInfoAndHistory } from '../../ui/ModuleInfoAndHistory';
import { OrientationGuard } from '../../ui/OrientationGuard';
import { PauseOverlay } from '../../ui/PauseOverlay';
import { SessionControlBar } from '../../ui/SessionControlBar';
import { SessionSummaryCard } from '../../ui/SessionSummaryCard';
import {
  generateGridBoard,
  generateVoronoiBoard,
  SchulteSessionTracker,
  shuffleGridBoard,
  shuffleVoronoiCells,
  type Point2D,
  type SchulteShuffleMode,
  type SchulteVariant,
  type VoronoiCell,
  type VoronoiCount,
  type VoronoiShape,
} from './engine';

export interface SchulteViewProps {
  readonly onPhaseChange: (phase: SessionPhase) => void;
  readonly onSessionSaved?: () => void;
  readonly onReturnHome: () => void;
}

const GRID_COLS_CLASS: Record<number, string> = {
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
  7: 'grid-cols-7',
  8: 'grid-cols-8',
  9: 'grid-cols-9',
};

const VORONOI_SHAPE_IDS: readonly VoronoiShape[] = [
  'circle',
  'hexagon',
  'octagon',
  'diamond',
  'square_voronoi',
];

const VORONOI_COUNTS: readonly VoronoiCount[] = [16, 25, 36, 49];

const SHUFFLE_MODES: readonly SchulteShuffleMode[] = ['none', 'unclicked', 'all'];

type ParsedVariant =
  | { mode: 'grid'; size: number }
  | { mode: 'voronoi'; shape: VoronoiShape; count: VoronoiCount };

function parseVariant(variant: SchulteVariant): ParsedVariant {
  if (variant.startsWith('grid_')) {
    const n = Number(variant.split('_')[1]?.split('x')[0] ?? 5);
    return { mode: 'grid', size: n };
  }
  const lastUnderscore = variant.lastIndexOf('_');
  const shape = variant.slice(0, lastUnderscore) as VoronoiShape;
  const count = Number(variant.slice(lastUnderscore + 1)) as VoronoiCount;
  return { mode: 'voronoi', shape, count };
}

const ShapeMiniIcon: React.FC<{ readonly shape: VoronoiShape }> = ({ shape }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="w-4 h-4 shrink-0">
    {shape === 'circle' && (
      <circle cx={12} cy={12} r={8.5} stroke="currentColor" strokeWidth={2} />
    )}
    {shape === 'hexagon' && (
      <polygon
        points="20.5,12 16.25,19.36 7.75,19.36 3.5,12 7.75,4.64 16.25,4.64"
        stroke="currentColor"
        strokeWidth={2}
      />
    )}
    {shape === 'octagon' && (
      <polygon
        points="15.5,3.5 20.5,8.5 20.5,15.5 15.5,20.5 8.5,20.5 3.5,15.5 3.5,8.5 8.5,3.5"
        stroke="currentColor"
        strokeWidth={2}
      />
    )}
    {shape === 'diamond' && (
      <polygon
        points="12,3 21,12 12,21 3,12"
        stroke="currentColor"
        strokeWidth={2}
      />
    )}
    {shape === 'square_voronoi' && (
      <rect x={4} y={4} width={16} height={16} rx={2} stroke="currentColor" strokeWidth={2} />
    )}
  </svg>
);

export const SchulteView: React.FC<SchulteViewProps> = ({
  onPhaseChange,
  onSessionSaved,
  onReturnHome,
}) => {
  const { t } = useI18n();
  const ms = t.modules.schulte;
  const [variant, setVariant] = useState<SchulteVariant>('grid_5x5');
  const [shuffleMode, setShuffleMode] = useState<SchulteShuffleMode>('none');
  const [phase, setPhase] = useState<SessionPhase>('IDLE');
  const sectionRef = useRef<HTMLElement>(null);
  const demoFocus = useRef(false);
  const keyboardStart = useRef(false);

  useLayoutEffect(() => {
    sectionRef.current?.focus();
  }, []);
  const [gridNumbers, setGridNumbers] = useState<number[]>(() => generateGridBoard(5));
  const [voronoiBoard, setVoronoiBoard] = useState<{
    boundary: Point2D[];
    cells: VoronoiCell[];
  }>(() => generateVoronoiBoard('circle', 25, 250));
  const [nextExpected, setNextExpected] = useState(1);
  const [errorCount, setErrorCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [lastSummary, setLastSummary] = useState<SessionRecord | null>(null);
  const [wrongFlashNum, setWrongFlashNum] = useState<number | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const [demoState, setDemoState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [demoCaption, setDemoCaption] = useState('');
  const [demoStepLabel, setDemoStepLabel] = useState('');
  const [demoTargetNum, setDemoTargetNum] = useState<number | null>(null);
  const [demoCompletedUpTo, setDemoCompletedUpTo] = useState(0);

  const smRef = useRef<SessionStateMachine | null>(null);
  const clockRef = useRef<FrameClock | null>(null);
  const inputRef = useRef<InputTracker | null>(null);
  const trackerRef = useRef<SchulteSessionTracker | null>(null);
  const startedAtRef = useRef<string>('');
  const startRafRef = useRef<number | null>(null);
  const demoSchedulerRef = useRef<DemoScheduler | null>(null);
  const demoStateRef = useRef<'idle' | 'playing' | 'done'>('idle');
  demoStateRef.current = demoState;

  const parsed = useMemo(() => parseVariant(variant), [variant]);
  const totalCount = parsed.mode === 'grid' ? parsed.size * parsed.size : parsed.count;

  const stopDemo = useCallback(() => {
    demoSchedulerRef.current?.cancelAll();
    setDemoState('idle');
    setDemoCaption('');
    setDemoStepLabel('');
    setDemoTargetNum(null);
    setDemoCompletedUpTo(0);
  }, []);

  const selectVariant = useCallback(
    (next: SchulteVariant) => {
      stopDemo();
      setVariant(next);
      const p = parseVariant(next);
      if (p.mode === 'grid') {
        setGridNumbers(generateGridBoard(p.size));
      } else {
        setVoronoiBoard(generateVoronoiBoard(p.shape, p.count, 250));
      }
    },
    [stopDemo],
  );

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
      if (startRafRef.current !== null) clock.cancelFrame(startRafRef.current);
      clock.stopMonitoring();
      sm.dispose();
    };
  }, [onPhaseChange]);

  useEffect(() => {
    if (phase !== 'RUNNING') return;
    const id = window.setInterval(() => {
      if (smRef.current) {
        setElapsedMs(smRef.current.getDurationMs());
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase]);

  const handlePauseToggle = useCallback(() => {
    const sm = smRef.current;
    const clock = clockRef.current;
    if (!sm || !clock) return;

    if (sm.getPhase() === 'RUNNING') {
      clock.stopMonitoring();
      sm.pause();
      setElapsedMs(sm.getDurationMs());
    } else if (sm.getPhase() === 'PAUSED') {
      clock.startMonitoring();
      sm.resume();
    }
  }, []);

  const handleAbandon = useCallback(() => {
    stopDemo();
    const sm = smRef.current;
    const clock = clockRef.current;
    if (startRafRef.current !== null && clock) {
      clock.cancelFrame(startRafRef.current);
      startRafRef.current = null;
    }
    clock?.stopMonitoring();
    sm?.reset();
    trackerRef.current = null;
    setNextExpected(1);
    setErrorCount(0);
    setElapsedMs(0);
    setLastSummary(null);
  }, [stopDemo]);

  const handleReturnHomeSafe = useCallback(() => {
    handleAbandon();
    onReturnHome();
  }, [handleAbandon, onReturnHome]);

  const startDemo = useCallback(() => {
    const scheduler = demoSchedulerRef.current;
    if (!scheduler) return;
    if (startRafRef.current !== null && clockRef.current) {
      clockRef.current.cancelFrame(startRafRef.current);
      startRafRef.current = null;
    }
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    setLastSummary(null);

    const token = scheduler.beginRun();
    const steps = Math.min(totalCount, 9);
    setDemoState('playing');
    setDemoCompletedUpTo(0);
    setDemoTargetNum(1);
    setDemoStepLabel(`1 / ${steps}`);
    setDemoCaption(ms.demoIntro(steps));

    for (let num = 1; num <= steps; num++) {
      scheduler.schedule(token, (num - 1) * 550 + 250, () => {
        setDemoTargetNum(num);
        setDemoStepLabel(`${num} / ${steps}`);
        setDemoCaption(ms.demoStep(num, steps));
      });
      scheduler.schedule(token, num * 550, () => {
        setDemoCompletedUpTo(num);
        if (num < steps && shuffleMode !== 'none') {
          const nextNum = num + 1;
          if (parsed.mode === 'grid') {
            setGridNumbers((prev) => shuffleGridBoard(prev, nextNum, shuffleMode));
          } else {
            setVoronoiBoard((prev) => ({
              ...prev,
              cells: shuffleVoronoiCells(prev.cells, nextNum, shuffleMode),
            }));
          }
        }
        if (num === steps) {
          setDemoTargetNum(null);
          setDemoState('done');
          setDemoCaption(ms.demoDone(totalCount));
        }
      });
    }
  }, [ms, parsed.mode, shuffleMode, totalCount]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') {
        if (demoStateRef.current !== 'idle') {
          e.preventDefault();
          demoFocus.current = true;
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

  useLayoutEffect(() => {
    if (!demoFocus.current || demoState !== 'idle') return;
    const button = sectionRef.current?.querySelector<HTMLButtonElement>('[data-testid="btn-auto-demo"]');
    if (button) {
      button.focus();
      demoFocus.current = false;
    }
  }, [demoState]);

  useLayoutEffect(() => {
    if (phase === 'RUNNING' && keyboardStart.current) {
      sectionRef.current?.focus();
      keyboardStart.current = false;
    }
  }, [phase]);

  const startSession = (device: InputDevice): void => {
    stopDemo();
    const sm = smRef.current;
    const clock = clockRef.current;
    const input = inputRef.current;
    if (!sm || !clock || !input) return;

    if (startRafRef.current !== null) {
      clock.cancelFrame(startRafRef.current);
      startRafRef.current = null;
    }

    input.reset();
    input.recordControlInteraction(device);
    keyboardStart.current = device === 'keyboard';
    clock.resetQualityFlags();

    if (parsed.mode === 'grid') {
      setGridNumbers(generateGridBoard(parsed.size));
    } else {
      setVoronoiBoard(generateVoronoiBoard(parsed.shape, parsed.count, 250));
    }

    trackerRef.current = new SchulteSessionTracker(totalCount, 0);
    setNextExpected(1);
    setErrorCount(0);
    setElapsedMs(0);
    setLastSummary(null);
    startedAtRef.current = new Date().toISOString();

    clock.startMonitoring();
    startRafRef.current = clock.scheduleFrame(() => {
      startRafRef.current = null;
      sm.startRunning();
    });
  };

  const startWithPointer = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.isPrimary && event.button === 0) startSession(classifyPointerEvent(event));
  };
  const startWithKeyboard = () => startSession('keyboard');

  const stopDemoAndRestoreFocus = useCallback(() => {
    demoFocus.current = true;
    stopDemo();
  }, [stopDemo]);

  const handleCellPointerDown = async (
    num: number,
    e: React.PointerEvent<HTMLElement | SVGElement>,
  ): Promise<void> => {
    e.preventDefault();
    const sm = smRef.current;
    const clock = clockRef.current;
    const input = inputRef.current;
    const tracker = trackerRef.current;
    if (!sm || !clock || !input || !tracker || sm.getPhase() !== 'RUNNING') {
      return;
    }

    const device = classifyPointerEvent(e);
    const runningMs = sm.getDurationMs();
    const { accepted, completed } = tracker.clickNumber(num, device, runningMs);

    if (!accepted) {
      setErrorCount(tracker.getErrorCount());
      setWrongFlashNum(num);
      window.setTimeout(() => setWrongFlashNum(null), 220);
      return;
    }

    input.captureResponse(device, null, true);
    const updatedNext = tracker.getNextExpected();
    setNextExpected(updatedNext);

    if (!completed && shuffleMode !== 'none') {
      if (parsed.mode === 'grid') {
        setGridNumbers((prev) => shuffleGridBoard(prev, updatedNext, shuffleMode));
      } else {
        setVoronoiBoard((prev) => ({
          ...prev,
          cells: shuffleVoronoiCells(prev.cells, updatedNext, shuffleMode),
        }));
      }
    }

    if (completed) {
      clock.stopMonitoring();
      if (clock.hadFrameDrop) sm.markFrameDrop();
      if (clock.hadVisibilityHidden) sm.markVisibilityHidden();

      const totalDurationMs = sm.finish();
      const trials = tracker.getTrials();
      const rts = trials
        .map((t) => t.reactionTimeMs)
        .filter((v): v is number => v !== null);
      const meanRt = rts.length > 0 ? rts.reduce((a, b) => a + b, 0) / rts.length : null;
      const totalAttempts = totalCount + tracker.getErrorCount();
      const sessionVariant =
        shuffleMode === 'none' ? variant : `${variant}_shuffle_${shuffleMode}`;
      const record: SessionRecord = {
        sessionId: crypto.randomUUID(),
        moduleId: 'schulte',
        variant: sessionVariant,
        startedAt: startedAtRef.current,
        durationMs: totalDurationMs,
        inputProfile: computeInputProfile(trials),
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        primaryMetricName: 'completionTimeMs',
        primaryMetricValue: totalDurationMs,
        accuracy: totalAttempts > 0 ? totalCount / totalAttempts : 1,
        meanReactionTimeMs: meanRt,
        qualityFlags: sm.getQualityFlags(),
        metadata: {
          errorCount: tracker.getErrorCount(),
          totalTargets: totalCount,
          shuffleMode,
        },
        trials,
      };
      await db.sessions.add(record);
      setElapsedMs(totalDurationMs);
      setLastSummary(record);
      setHistoryRefresh((c) => c + 1);
      onSessionSaved?.();
    }
  };

  const centerNum =
    parsed.mode === 'grid' && parsed.size % 2 === 1
      ? Math.ceil((parsed.size * parsed.size) / 2)
      : -1;

  const boundaryPointsAttr = useMemo(
    () => voronoiBoard.boundary.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
    [voronoiBoard.boundary],
  );

  const baseVariantLabel =
    parsed.mode === 'grid'
      ? ms.gridBadge(parsed.size)
      : ms.voronoiBadge(ms.shapes[parsed.shape], parsed.count);
  const variantLabel =
    shuffleMode === 'none'
      ? baseVariantLabel
      : `${baseVariantLabel} · ${ms.shuffleModes[shuffleMode]}`;

  return (
    <section data-auto-demo-layout={demoState === 'playing' ? 'playing' : undefined} ref={sectionRef} tabIndex={-1} data-training-focus aria-label={ms.sectionAria} className="max-w-5xl mx-auto space-y-5">
      <OrientationGuard moduleLabel={ms.orientationLabel} />

      <SessionControlBar
        moduleTitle={ms.controlTitle}
        variantBadge={variantLabel}
        phase={phase}
        onReturnHome={handleReturnHomeSafe}
        onPauseToggle={handlePauseToggle}
        onAbandon={handleAbandon}
        onStartDemo={startDemo}
        isDemo={demoState !== 'idle'}
        onStopDemo={stopDemoAndRestoreFocus}
        statusItems={[
          {
            label: ms.statusTarget,
            value: `${Math.min(nextExpected, totalCount)} / ${totalCount}`,
            tone: 'primary',
          },
          { label: ms.statusTime, value: `${(elapsedMs / 1000).toFixed(1)}s`, tone: 'neutral' },
          { label: ms.statusErrors, value: String(errorCount), tone: errorCount > 0 ? 'danger' : 'neutral' },
        ]}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="schulte-start"
              onPointerDown={startWithPointer}
              onClick={(e) => { if (e.detail === 0) startWithKeyboard(); }}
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
        onStop={stopDemoAndRestoreFocus}
      />

      {/* Stimulus Stage Card */}
      <AutoDemoStage playing={demoState === 'playing'} className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-5 sm:p-8 shadow-studio space-y-5">
        <PauseOverlay
          visible={phase === 'PAUSED'}
          moduleTitle={ms.controlTitle}
          onResume={handlePauseToggle}
          onAbandon={handleAbandon}
          onReturnHome={handleReturnHomeSafe}
        />

        {/* Quick Shape & Mode Selector (IDLE / SUMMARY) */}
        {(phase === 'IDLE' || phase === 'SUMMARY') && demoState !== 'playing' && (
          <div className="rounded-2xl bg-[#f7f9fc] border border-[#c4c6cf]/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
            <select
              id="schulte-variant"
              aria-label={ms.variantAria}
              data-testid="schulte-variant"
              value={variant}
              onChange={(e) => selectVariant(e.target.value as SchulteVariant)}
              className="min-h-12 w-full sm:w-auto max-w-full px-3 rounded-xl border border-[#c4c6cf] bg-[#f7f9fc] text-sm font-semibold text-[#191c1e]"
            >
              <optgroup label={ms.gridGroupLabel}>
                {[3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <option key={n} value={`grid_${n}x${n}`}>
                    {ms.gridOptionLabel(n, n * n)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={ms.voronoiGroupLabel}>
                {VORONOI_SHAPE_IDS.flatMap((shapeId) =>
                  VORONOI_COUNTS.map((cnt) => {
                    const val = `${shapeId}_${cnt}` as SchulteVariant;
                    return (
                      <option key={val} value={val}>
                        {ms.voronoiOptionLabel(ms.shapes[shapeId], cnt)}
                      </option>
                    );
                  }),
                )}
              </optgroup>
            </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="schulte-mode-grid"
                  onClick={() => {
                    if (parsed.mode !== 'grid') selectVariant('grid_5x5');
                  }}
                  className={`btn-tactile min-h-12 px-4 rounded-xl text-xs sm:text-sm font-semibold ${
                    parsed.mode === 'grid'
                      ? 'bg-brand-primary text-white'
                      : 'bg-white border border-[#c4c6cf] text-[#43474e]'
                  }`}
                >
                  {ms.modeGridBtn}
                </button>
                <button
                  type="button"
                  data-testid="schulte-mode-voronoi"
                  onClick={() => {
                    if (parsed.mode !== 'voronoi') selectVariant('circle_25');
                  }}
                  className={`btn-tactile min-h-12 px-4 rounded-xl text-xs sm:text-sm font-semibold ${
                    parsed.mode === 'voronoi'
                      ? 'bg-brand-primary text-white'
                      : 'bg-white border border-[#c4c6cf] text-[#43474e]'
                  }`}
                >
                  {ms.modeVoronoiBtn}
                </button>
              </div>
              <span className="text-xs text-[#74777f]">
                {ms.modeHint}
              </span>
            </div>

            {parsed.mode === 'voronoi' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={ms.voronoiShapesAria}>
                  {VORONOI_SHAPE_IDS.map((shapeId) => {
                    const active = parsed.shape === shapeId;
                    return (
                      <button
                        key={shapeId}
                        type="button"
                        data-testid={`voronoi-shape-${shapeId}`}
                        onClick={() => selectVariant(`${shapeId}_${parsed.count}` as SchulteVariant)}
                        className={`btn-tactile min-h-12 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border ${
                          active
                            ? 'bg-brand-primary text-white border-brand-primary'
                            : 'bg-white hover:bg-[#eceef1] text-[#191c1e] border-[#c4c6cf]/80'
                        }`}
                      >
                        <ShapeMiniIcon shape={shapeId} />
                        <span>{ms.shapes[shapeId]}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={ms.voronoiCountsAria}>
                  {VORONOI_COUNTS.map((cnt) => {
                    const active = parsed.count === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        data-testid={`voronoi-count-${cnt}`}
                        onClick={() => selectVariant(`${parsed.shape}_${cnt}` as SchulteVariant)}
                        className={`btn-tactile min-h-12 px-3 rounded-xl text-xs font-semibold tabular-nums border ${
                          active
                            ? 'bg-brand-secondary text-white border-brand-secondary'
                            : 'bg-white hover:bg-[#eceef1] text-[#191c1e] border-[#c4c6cf]/80'
                        }`}
                      >
                        {ms.countUnit(cnt)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#c4c6cf]/40">
              <span className="text-xs font-semibold text-[#43474e]">{ms.shuffleLabel}</span>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={ms.shuffleAria}>
                {SHUFFLE_MODES.map((mode) => {
                  const active = shuffleMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      data-testid={`schulte-shuffle-${mode}`}
                      aria-pressed={active}
                      onClick={() => setShuffleMode(mode)}
                      className={`btn-tactile min-h-12 px-3 rounded-xl text-xs font-semibold border ${
                        active
                          ? 'bg-brand-primary text-white border-brand-primary'
                          : 'bg-white hover:bg-[#eceef1] text-[#191c1e] border-[#c4c6cf]/80'
                      }`}
                    >
                      {ms.shuffleModes[mode]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {(phase === 'RUNNING' || phase === 'IDLE') && parsed.mode === 'grid' && (
          <div className="space-y-4">
            <div className="schulte-board">
            <div
              data-testid="schulte-grid"
              className={`schulte-board-grid grid ${GRID_COLS_CLASS[parsed.size] ?? 'grid-cols-5'} select-none`}
            >
              {(phase === 'IDLE' && demoState === 'idle'
                ? Array.from({ length: parsed.size * parsed.size }, (_, i) => i + 1)
                : gridNumbers
              ).map((num, idx) => {
                const isDone =
                  (phase === 'RUNNING' && num < nextExpected) ||
                  (demoState !== 'idle' && num <= demoCompletedUpTo);
                const isDemoTarget = demoState !== 'idle' && demoTargetNum === num;
                const isWrong = wrongFlashNum === num;
                const isCenterAnchor =
                  centerNum !== -1 && idx === Math.floor((parsed.size * parsed.size) / 2);
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`schulte-cell-${num}`}
                    disabled={phase !== 'RUNNING'}
                    onPointerDown={(e) => {
                      void handleCellPointerDown(num, e);
                    }}
                    className={`btn-tactile schulte-board-cell aspect-square border font-bold tabular-nums flex items-center justify-center ${
                      isWrong
                        ? 'animate-cell-error bg-[#ba1a1a] text-white border-[#ba1a1a]'
                        : isDemoTarget
                          ? 'ring-4 ring-[#fcb973] bg-[#fdba74] text-[#191c1e] border-[#ea580c] scale-105'
                          : isDone
                            ? 'bg-[#f2f4f7] text-[#94a3b8] border-[#e0e3e6]'
                            : isCenterAnchor
                              ? 'bg-[#ffdcbd]/45 hover:bg-[#ffdcbd]/70 text-brand-primary border-[#fcb973]'
                              : 'bg-[#f7f9fc] hover:bg-[#eceef1] text-[#191c1e] border-[#c4c6cf]/70'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
            </div>
            <p className="text-center text-xs text-[#74777f]">
              {phase === 'IDLE'
                ? ms.idleGridHint(totalCount)
                : ms.runningHint(totalCount)}
            </p>
          </div>
        )}

        {(phase === 'RUNNING' || phase === 'IDLE') && parsed.mode === 'voronoi' && (
          <div className="schulte-board select-none space-y-3">
            <svg
              viewBox="-262 -262 524 524"
              className="w-full h-auto block"
              role="img"
              aria-label={ms.boardAria(variantLabel)}
            >
              <polygon
                points={boundaryPointsAttr}
                className="voronoi-frame"
                fill="#F7F9FC"
                stroke="#022448"
                strokeWidth={3}
              />
              {voronoiBoard.cells.map((cell, idx) => {
                const pointsAttr = cell.polygon
                  .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                  .join(' ');
                const isDone =
                  (phase === 'RUNNING' && cell.number < nextExpected) ||
                  (demoState !== 'idle' && cell.number <= demoCompletedUpTo);
                const isDemoTarget = demoState !== 'idle' && demoTargetNum === cell.number;
                const isWrong = phase === 'RUNNING' && wrongFlashNum === cell.number;
                const polyClass =
                  isWrong || isDemoTarget
                    ? ''
                    : cell.isAnchor && !isDone
                      ? ''
                      : isDone
                        ? 'voronoi-cell-done'
                        : 'voronoi-cell-default';
                const fill = isWrong
                  ? '#BA1A1A'
                  : isDemoTarget
                    ? '#FDBA74'
                    : isDone
                      ? '#E6E8EB'
                      : cell.isAnchor
                        ? '#FDBA74'
                        : '#FFFFFF';
                return (
                  <g
                    key={idx}
                    data-testid={`schulte-cell-${cell.number}`}
                    className={phase === 'RUNNING' ? 'cursor-pointer' : 'cursor-default'}
                    onPointerDown={(e) => {
                      if (phase === 'RUNNING') {
                        void handleCellPointerDown(cell.number, e);
                      }
                    }}
                  >
                    <polygon
                      points={pointsAttr}
                      className={polyClass}
                      fill={fill}
                      stroke={isDemoTarget ? '#EA580C' : '#43474E'}
                      strokeWidth={isDemoTarget ? 3.5 : 1.5}
                    />
                    <text
                      x={cell.centroid.x}
                      y={cell.centroid.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={parsed.count >= 49 ? 14 : 17}
                      fontWeight={700}
                      className={
                        isWrong || isDemoTarget || (cell.isAnchor && !isDone)
                          ? ''
                          : 'voronoi-cell-text'
                      }
                      fill={
                        isWrong
                          ? '#FFFFFF'
                          : isDemoTarget || (cell.isAnchor && !isDone)
                            ? '#191C1E'
                            : isDone
                              ? '#74777F'
                              : '#191C1E'
                      }
                    >
                      {cell.number}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="text-center text-xs text-[#74777f]">
              {phase === 'IDLE'
                ? ms.idleVoronoiHint(variantLabel)
                : ms.runningHint(totalCount)}
            </p>
          </div>
        )}

        {phase === 'SUMMARY' && lastSummary && (
          <SessionSummaryCard
            testId="schulte-summary"
            qualityFlags={lastSummary.qualityFlags}
            onRestart={startWithPointer}
            onKeyboardRestart={startWithKeyboard}
            onReturnHome={handleReturnHomeSafe}
            metrics={[
              {
                label: ms.summaryTime,
                value: `${Math.round(lastSummary.primaryMetricValue)} ms`,
                accent: 'primary',
              },
              {
                label: ms.summaryErrors,
                value: ms.summaryErrorUnit(Number(lastSummary.metadata.errorCount ?? 0)),
                accent: Number(lastSummary.metadata.errorCount ?? 0) > 0 ? 'danger' : 'success',
              },
              {
                label: ms.summaryInput,
                value: lastSummary.inputProfile,
              },
              {
                label: ms.summaryMeanRt,
                value:
                  lastSummary.meanReactionTimeMs !== null
                    ? `${Math.round(lastSummary.meanReactionTimeMs)} ms`
                    : 'N/A',
              },
            ]}
          />
        )}
      </AutoDemoStage>

      <ModuleInfoAndHistory
        moduleId="schulte"
        phase={phase}
        refreshTrigger={historyRefresh}
        onHistoryChanged={onSessionSaved}
      />
    </section>
  );
};
