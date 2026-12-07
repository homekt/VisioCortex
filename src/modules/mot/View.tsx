/**
 * 程式名稱：View.tsx
 * 生成日期：2026-12-05
 * 生成時間：21:20
 * 程式用途：依 Stitch Focus Arena 設計實作 MOT 多目標追蹤介面，修復靜態與深色繪圖、支援自動展示與隨時暫停凍結球體
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FrameClock } from '../../core/clock';
import { DEMO_TIME_SCALE, DemoScheduler } from '../../core/demoRunner';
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
  createMotBalls,
  MOT_BALL_RADIUS,
  MOT_INITIAL_SPEED,
  MOT_TOTAL_TRIALS,
  MOT_WORLD_H,
  MOT_WORLD_W,
  MotSessionEngine,
  stepMotPhysics,
  type MotBall,
} from './engine';

export interface MotViewProps {
  readonly onPhaseChange: (phase: SessionPhase) => void;
  readonly onSessionSaved?: () => void;
  readonly onReturnHome: () => void;
}

type TrialSubPhase = 'CUE' | 'MOVE' | 'QUERY' | 'FEEDBACK';
type DemoState = 'idle' | 'playing' | 'done';

export const MotView: React.FC<MotViewProps> = ({
  onPhaseChange,
  onSessionSaved,
  onReturnHome,
}) => {
  const { t } = useI18n();
  const mm = t.modules.mot;
  const [totalBalls, setTotalBalls] = useState(10);
  const [targetCount, setTargetCount] = useState(4);
  const [phase, setPhase] = useState<SessionPhase>('IDLE');
  const [trialIndex, setTrialIndex] = useState(0);
  const [subPhase, setSubPhase] = useState<TrialSubPhase>('CUE');
  const [currentSpeed, setCurrentSpeed] = useState(MOT_INITIAL_SPEED);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [lastFeedback, setLastFeedback] = useState<string>('');
  const [lastSummary, setLastSummary] = useState<SessionRecord | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const [demoState, setDemoState] = useState<DemoState>('idle');
  const [demoCaption, setDemoCaption] = useState('');
  const [demoStepLabel, setDemoStepLabel] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<MotBall[]>([]);
  const subPhaseRef = useRef<TrialSubPhase>('CUE');
  const selectedIdsRef = useRef<number[]>([]);
  const queryStartT0Ref = useRef<number>(0);
  const queryDeviceRef = useRef<InputDevice>('mouse');

  const smRef = useRef<SessionStateMachine | null>(null);
  const clockRef = useRef<FrameClock | null>(null);
  const inputRef = useRef<InputTracker | null>(null);
  const engineRef = useRef<MotSessionEngine | null>(null);
  const startedAtRef = useRef<string>('');
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const demoSchedulerRef = useRef<DemoScheduler | null>(null);
  const demoStateRef = useRef<DemoState>('idle');
  const demoCursorRef = useRef<{ x: number; y: number } | null>(null);
  const demoShowTrackingHintRef = useRef(false);

  const subStageStartedAtRef = useRef<number>(0);
  const subStageTotalMsRef = useRef<number>(0);
  const subStageRemainingMsRef = useRef<number>(0);

  subPhaseRef.current = subPhase;
  selectedIdsRef.current = selectedIds;
  demoStateRef.current = demoState;

  const clearScheduledWork = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const drawScene = useCallback((nowTs?: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark =
      typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const palette = isDark
      ? {
          bg: '#131b27',
          grid: '#243347',
          distractor: '#4b7bb5',
          distractorStroke: '#e2e8f0',
          targetCue: '#fb923c',
          targetHalo: '#fdba74',
          targetStroke: '#fff7ed',
          querySelected: '#5ea892',
          queryStroke: '#eef2f7',
          hit: '#34d399',
          missed: '#fb923c',
          falseSel: '#ef4444',
          labelDark: '#0d131c',
          labelLight: '#ffffff',
          hintRing: '#fdba74',
        }
      : {
          bg: '#F7F9FC',
          grid: '#E6E8EB',
          distractor: '#1E3A5F',
          distractorStroke: '#FFFFFF',
          targetCue: '#FDBA74',
          targetHalo: '#EA580C',
          targetStroke: '#7C2D12',
          querySelected: '#6B8E82',
          queryStroke: '#022448',
          hit: '#43655A',
          missed: '#FDBA74',
          falseSel: '#BA1A1A',
          labelDark: '#191C1E',
          labelLight: '#FFFFFF',
          hintRing: '#EA580C',
        };

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, MOT_WORLD_W, MOT_WORLD_H);

    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    for (let x = 60; x < MOT_WORLD_W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, MOT_WORLD_H);
      ctx.stroke();
    }
    for (let y = 60; y < MOT_WORLD_H; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(MOT_WORLD_W, y);
      ctx.stroke();
    }

    const sp = subPhaseRef.current;
    const selectedArr = selectedIdsRef.current;
    const selectedSet = new Set(selectedArr);
    const pulsePhase = nowTs !== undefined ? 0.5 + 0.5 * Math.sin(nowTs / 180) : 0.7;

    for (const ball of ballsRef.current) {
      const isSelected = selectedSet.has(ball.id);

      // Pulsing outer halo on CUE targets
      if (sp === 'CUE' && ball.isTarget) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, MOT_BALL_RADIUS + 7 + pulsePhase * 4, 0, Math.PI * 2);
        ctx.strokeStyle = palette.targetHalo;
        ctx.globalAlpha = 0.35 + pulsePhase * 0.45;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // Demo-only subtle tracking ring during MOVE
      if (sp === 'MOVE' && demoShowTrackingHintRef.current && ball.isTarget) {
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, MOT_BALL_RADIUS + 8, 0, Math.PI * 2);
        ctx.strokeStyle = palette.hintRing;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.arc(ball.x, ball.y, MOT_BALL_RADIUS, 0, Math.PI * 2);

      let fillColor = palette.distractor;
      let strokeColor = palette.distractorStroke;
      let strokeWidth = 2;

      if (sp === 'CUE' && ball.isTarget) {
        fillColor = palette.targetCue;
        strokeColor = palette.targetStroke;
        strokeWidth = 3;
      } else if (sp === 'FEEDBACK') {
        if (ball.isTarget && isSelected) {
          fillColor = palette.hit;
          strokeColor = palette.labelLight;
          strokeWidth = 3;
        } else if (ball.isTarget) {
          fillColor = palette.missed;
          strokeColor = palette.targetStroke;
          strokeWidth = 3;
        } else if (isSelected) {
          fillColor = palette.falseSel;
          strokeColor = palette.labelLight;
          strokeWidth = 3;
        }
      } else if (sp === 'QUERY' && isSelected) {
        fillColor = palette.querySelected;
        strokeColor = palette.queryStroke;
        strokeWidth = 4;
      }

      ctx.fillStyle = fillColor;
      ctx.fill();
      ctx.lineWidth = strokeWidth;
      ctx.strokeStyle = strokeColor;
      ctx.stroke();

      // Subtle specular highlight so spheres read cleanly
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        ball.x - MOT_BALL_RADIUS * 0.3,
        ball.y - MOT_BALL_RADIUS * 0.3,
        MOT_BALL_RADIUS * 0.24,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fill();
      ctx.restore();

      // Selection order badge or feedback symbol
      if (sp === 'QUERY' && isSelected) {
        const orderIdx = selectedArr.indexOf(ball.id) + 1;
        ctx.fillStyle = palette.labelLight;
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(orderIdx), ball.x, ball.y);
      } else if (sp === 'FEEDBACK') {
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (ball.isTarget && isSelected) {
          ctx.fillStyle = palette.labelLight;
          ctx.fillText('✓', ball.x, ball.y);
        } else if (ball.isTarget) {
          ctx.fillStyle = palette.labelDark;
          ctx.fillText('!', ball.x, ball.y);
        } else if (isSelected) {
          ctx.fillStyle = palette.labelLight;
          ctx.fillText('✕', ball.x, ball.y);
        }
      }
    }

    // Virtual demo cursor ring during QUERY auto-demo
    if (demoCursorRef.current) {
      const { x, y } = demoCursorRef.current;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, MOT_BALL_RADIUS + 12, 0, Math.PI * 2);
      ctx.strokeStyle = palette.targetHalo;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = palette.targetHalo;
      ctx.fill();
      ctx.restore();
    }
  }, []);

  const resetPreviewBoard = useCallback(
    (ballsCount: number, targetsCount: number) => {
      ballsRef.current = createMotBalls(ballsCount, targetsCount, MOT_INITIAL_SPEED);
      subPhaseRef.current = 'CUE';
      setSubPhase('CUE');
      selectedIdsRef.current = [];
      setSelectedIds([]);
      demoCursorRef.current = null;
      demoShowTrackingHintRef.current = false;
      requestAnimationFrame(() => drawScene());
    },
    [drawScene],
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

    const observer = new MutationObserver(() => {
      requestAnimationFrame(() => drawScene());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      unsub();
      observer.disconnect();
      demoScheduler.cancelAll();
      clearScheduledWork();
      clock.stopMonitoring();
      sm.dispose();
    };
  }, [clearScheduledWork, drawScene, onPhaseChange]);

  // Keep IDLE preview canvas populated when settings change or returning to IDLE
  useEffect(() => {
    if (phase === 'IDLE' && demoState === 'idle') {
      resetPreviewBoard(totalBalls, targetCount);
    }
  }, [demoState, phase, resetPreviewBoard, targetCount, totalBalls]);

  // Repaint after any layout/state transition whenever canvas is visible
  useEffect(() => {
    if (phase !== 'PAUSED') {
      const id = requestAnimationFrame(() => drawScene());
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [demoState, drawScene, phase, selectedIds, subPhase, targetCount, totalBalls]);

  const stopDemo = useCallback(() => {
    demoSchedulerRef.current?.cancelAll();
    demoCursorRef.current = null;
    demoShowTrackingHintRef.current = false;
    setDemoState('idle');
    setDemoCaption('');
    setDemoStepLabel('');
    resetPreviewBoard(totalBalls, targetCount);
  }, [resetPreviewBoard, targetCount, totalBalls]);

  const startDemo = useCallback(() => {
    const scheduler = demoSchedulerRef.current;
    if (!scheduler) return;
    clearScheduledWork();
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    setLastSummary(null);
    setLastFeedback('');

    const token = scheduler.beginRun();
    demoCursorRef.current = null;
    demoShowTrackingHintRef.current = false;
    setDemoState('playing');
    setDemoStepLabel('1 / 4');
    setDemoCaption(mm.demoStep1(targetCount));

    const demoBalls = createMotBalls(totalBalls, targetCount, 210);
    ballsRef.current = demoBalls;
    selectedIdsRef.current = [];
    setSelectedIds([]);
    subPhaseRef.current = 'CUE';
    setSubPhase('CUE');

    const runCueAnim = (now: number): void => {
      if (!scheduler.isActive(token) || subPhaseRef.current !== 'CUE') return;
      drawScene(now);
      scheduler.scheduleRaf(token, runCueAnim);
    };
    scheduler.scheduleRaf(token, runCueAnim);

    scheduler.schedule(token, 2000, () => {
      subPhaseRef.current = 'MOVE';
      setSubPhase('MOVE');
      demoShowTrackingHintRef.current = true;
      setDemoStepLabel('2 / 4');
      setDemoCaption(mm.demoStep2);

      const moveStart = performance.now();
      let lastTs = moveStart;
      const moveDuration = 3800 * DEMO_TIME_SCALE;

      const stepDemoMove = (now: number): void => {
        if (!scheduler.isActive(token)) return;
        const dt = (now - lastTs) / (1000 * DEMO_TIME_SCALE);
        lastTs = now;
        stepMotPhysics(ballsRef.current, dt);
        drawScene(now);

        if (now - moveStart < moveDuration) {
          scheduler.scheduleRaf(token, stepDemoMove);
        } else {
          demoShowTrackingHintRef.current = false;
          subPhaseRef.current = 'QUERY';
          setSubPhase('QUERY');
          setDemoStepLabel('3 / 4');

          const targets = ballsRef.current.filter((b) => b.isTarget);
          setDemoCaption(mm.demoStep3(0, targets.length));

          targets.forEach((target, idx) => {
            scheduler.schedule(token, 550 * (idx + 1), () => {
              demoCursorRef.current = { x: target.x, y: target.y };
              const nextSel = [...selectedIdsRef.current, target.id];
              selectedIdsRef.current = nextSel;
              setSelectedIds(nextSel);
              setDemoCaption(mm.demoStep3(idx + 1, targets.length));
              drawScene();
            });
          });

          scheduler.schedule(token, 550 * (targets.length + 1) + 250, () => {
            demoCursorRef.current = null;
            subPhaseRef.current = 'FEEDBACK';
            setSubPhase('FEEDBACK');
            setLastFeedback(mm.demoFeedbackHit);
            setDemoStepLabel('4 / 4');
            setDemoCaption(mm.demoStep4);
            drawScene();
            setDemoState('done');
          });
        }
      };

      scheduler.scheduleRaf(token, stepDemoMove);
    });
  }, [clearScheduledWork, drawScene, mm, targetCount, totalBalls]);

  const finalizeSession = useCallback(
    async (nextSpeed: number) => {
      const sm = smRef.current;
      const clock = clockRef.current;
      const engine = engineRef.current;
      if (!sm || !clock || !engine) return;

      clock.stopMonitoring();
      if (clock.hadFrameDrop) sm.markFrameDrop();
      if (clock.hadVisibilityHidden) sm.markVisibilityHidden();

      const durationMs = sm.finish();
      const trials = engine.getTrials();
      const rts = trials
        .map((t) => t.reactionTimeMs)
        .filter((v): v is number => v !== null);
      const record: SessionRecord = {
        sessionId: crypto.randomUUID(),
        moduleId: 'mot',
        variant: `M${totalBalls}_T${targetCount}`,
        startedAt: startedAtRef.current,
        durationMs,
        inputProfile: computeInputProfile(trials),
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        primaryMetricName: 'last6GeoMeanSpeedPxPerSec',
        primaryMetricValue: engine.getLast6GeoMeanSpeedPxPerSec(),
        accuracy: engine.getAccuracy(),
        meanReactionTimeMs:
          rts.length > 0 ? rts.reduce((a, b) => a + b, 0) / rts.length : null,
        qualityFlags: sm.getQualityFlags(),
        metadata: {
          totalBalls,
          targetCount,
          finalSpeedPxPerSec: nextSpeed,
        },
        trials,
      };
      await db.sessions.add(record);
      setLastSummary(record);
      setHistoryRefresh((c) => c + 1);
      onSessionSaved?.();
    },
    [onSessionSaved, targetCount, totalBalls],
  );

  const startMovePhase = useCallback(
    (durationMs: number) => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setSubPhase('MOVE');
      subPhaseRef.current = 'MOVE';
      let lastTs = performance.now();
      subStageStartedAtRef.current = lastTs;
      subStageTotalMsRef.current = durationMs;

      const animate = (now: number): void => {
        if (smRef.current?.getPhase() !== 'RUNNING') return;
        const dt = (now - lastTs) / 1000;
        lastTs = now;
        stepMotPhysics(ballsRef.current, dt);
        drawScene(now);

        if (now - subStageStartedAtRef.current < subStageTotalMsRef.current) {
          rafRef.current = requestAnimationFrame(animate);
        } else {
          rafRef.current = null;
          setSubPhase('QUERY');
          subPhaseRef.current = 'QUERY';
          queryStartT0Ref.current = performance.now();
          drawScene();
        }
      };

      rafRef.current = requestAnimationFrame(animate);
    },
    [drawScene],
  );

  const startCuePhase = useCallback(
    (durationMs: number) => {
      setSubPhase('CUE');
      subPhaseRef.current = 'CUE';
      subStageStartedAtRef.current = performance.now();
      subStageTotalMsRef.current = durationMs;

      const animateCue = (now: number): void => {
        if (smRef.current?.getPhase() !== 'RUNNING' || subPhaseRef.current !== 'CUE') return;
        drawScene(now);
        rafRef.current = requestAnimationFrame(animateCue);
      };
      rafRef.current = requestAnimationFrame(animateCue);

      timerRef.current = window.setTimeout(() => {
        if (smRef.current?.getPhase() !== 'RUNNING') return;
        startMovePhase(8000);
      }, durationMs);
    },
    [drawScene, startMovePhase],
  );

  const beginTrial = useCallback(
    (idx: number) => {
      const engine = engineRef.current;
      if (!engine) return;
      const speed = engine.getCurrentSpeed();
      setTrialIndex(idx);
      setCurrentSpeed(speed);
      setSelectedIds([]);
      selectedIdsRef.current = [];
      setLastFeedback('');
      ballsRef.current = createMotBalls(totalBalls, targetCount, speed);
      startCuePhase(2000);
    },
    [startCuePhase, targetCount, totalBalls],
  );

  const startFeedbackPhase = useCallback(
    (durationMs: number, nextSpeed: number) => {
      const engine = engineRef.current;
      if (!engine) return;
      setSubPhase('FEEDBACK');
      subPhaseRef.current = 'FEEDBACK';
      subStageStartedAtRef.current = performance.now();
      subStageTotalMsRef.current = durationMs;
      drawScene();

      const completedCount = engine.getTrials().length;
      timerRef.current = window.setTimeout(() => {
        if (smRef.current?.getPhase() !== 'RUNNING') return;
        if (completedCount >= MOT_TOTAL_TRIALS) {
          void finalizeSession(nextSpeed);
        } else {
          beginTrial(completedCount);
        }
      }, durationMs);
    },
    [beginTrial, drawScene, finalizeSession],
  );

  const handlePauseToggle = useCallback(() => {
    const sm = smRef.current;
    const clock = clockRef.current;
    if (!sm || !clock) return;

    if (sm.getPhase() === 'RUNNING') {
      const elapsed = performance.now() - subStageStartedAtRef.current;
      subStageRemainingMsRef.current = Math.max(100, subStageTotalMsRef.current - elapsed);
      clearScheduledWork();
      clock.stopMonitoring();
      sm.pause();
    } else if (sm.getPhase() === 'PAUSED') {
      clock.startMonitoring();
      sm.resume();
      const sp = subPhaseRef.current;
      if (sp === 'CUE') {
        startCuePhase(subStageRemainingMsRef.current);
      } else if (sp === 'MOVE') {
        startMovePhase(subStageRemainingMsRef.current);
      } else if (sp === 'QUERY') {
        queryStartT0Ref.current = performance.now();
        requestAnimationFrame(() => drawScene());
      } else if (sp === 'FEEDBACK') {
        const nextSpd = engineRef.current?.getCurrentSpeed() ?? MOT_INITIAL_SPEED;
        startFeedbackPhase(subStageRemainingMsRef.current, nextSpd);
      }
    }
  }, [clearScheduledWork, drawScene, startCuePhase, startFeedbackPhase, startMovePhase]);

  const handleAbandon = useCallback(() => {
    demoSchedulerRef.current?.cancelAll();
    demoCursorRef.current = null;
    demoShowTrackingHintRef.current = false;
    setDemoState('idle');
    setDemoCaption('');
    setDemoStepLabel('');
    clearScheduledWork();
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    engineRef.current = null;
    setLastFeedback('');
    setLastSummary(null);
    resetPreviewBoard(totalBalls, targetCount);
  }, [clearScheduledWork, resetPreviewBoard, targetCount, totalBalls]);

  const handleReturnHomeSafe = useCallback(() => {
    handleAbandon();
    onReturnHome();
  }, [handleAbandon, onReturnHome]);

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
    const sm = smRef.current;
    const clock = clockRef.current;
    const input = inputRef.current;
    if (!sm || !clock || !input) return;

    demoSchedulerRef.current?.cancelAll();
    demoCursorRef.current = null;
    demoShowTrackingHintRef.current = false;
    setDemoState('idle');
    setDemoCaption('');
    setDemoStepLabel('');

    clearScheduledWork();
    input.reset();
    input.recordControlInteraction(classifyPointerEvent(e));
    clock.resetQualityFlags();
    engineRef.current = new MotSessionEngine();
    setLastSummary(null);
    startedAtRef.current = new Date().toISOString();

    clock.startMonitoring();
    sm.startRunning();
    beginTrial(0);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    if (phase !== 'RUNNING' || subPhase !== 'QUERY' || demoState !== 'idle') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scaleX = MOT_WORLD_W / rect.width;
    const scaleY = MOT_WORLD_H / rect.height;
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;

    queryDeviceRef.current = classifyPointerEvent(e);

    for (const ball of ballsRef.current) {
      if (Math.hypot(px - ball.x, py - ball.y) <= MOT_BALL_RADIUS * 1.35) {
        setSelectedIds((prev) => {
          const exists = prev.includes(ball.id);
          const next = exists
            ? prev.filter((id) => id !== ball.id)
            : prev.length < targetCount
              ? [...prev, ball.id]
              : prev;
          selectedIdsRef.current = next;
          drawScene();
          return next;
        });
        break;
      }
    }
  };

  const handleConfirmQuery = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const sm = smRef.current;
    const input = inputRef.current;
    const engine = engineRef.current;
    if (!sm || !input || !engine || subPhase !== 'QUERY') return;
    if (selectedIds.length !== targetCount) return;

    input.recordControlInteraction(classifyPointerEvent(e));
    const device = queryDeviceRef.current;
    const rt = Math.max(0, performance.now() - queryStartT0Ref.current);
    input.captureResponse(device, queryStartT0Ref.current, true);

    const targetIds = ballsRef.current.filter((b) => b.isTarget).map((b) => b.id);
    const { isCorrect, nextSpeed } = engine.recordTrial(
      selectedIds,
      targetIds,
      device,
      rt,
      sm.getDurationMs(),
    );

    setLastFeedback(isCorrect ? mm.feedbackHit : mm.feedbackMiss);
    startFeedbackPhase(1500, nextSpeed);
  };

  const subPhaseLabel =
    subPhase === 'CUE'
      ? mm.subCue
      : subPhase === 'MOVE'
        ? mm.subMove
        : subPhase === 'QUERY'
          ? mm.subQuery(selectedIds.length, targetCount)
          : lastFeedback;

  return (
    <section data-auto-demo-layout={demoState === 'playing' ? 'playing' : undefined} aria-label={mm.sectionAria} className="max-w-5xl mx-auto space-y-5">
      <OrientationGuard moduleLabel={mm.orientationLabel} />

      <SessionControlBar
        moduleTitle={mm.controlTitle}
        variantBadge={mm.badge(totalBalls, targetCount)}
        phase={phase}
        onReturnHome={handleReturnHomeSafe}
        onPauseToggle={handlePauseToggle}
        onAbandon={handleAbandon}
        onStartDemo={startDemo}
        isDemo={demoState !== 'idle'}
        onStopDemo={stopDemo}
        statusItems={[
          { label: mm.statusTrial, value: `${trialIndex + 1} / ${MOT_TOTAL_TRIALS}`, tone: 'primary' },
          { label: mm.statusSpeed, value: `${currentSpeed.toFixed(1)} px/s`, tone: 'neutral' },
          { label: mm.statusStage, value: subPhaseLabel, tone: 'accent' },
        ]}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={mm.totalBallsAria}
              value={totalBalls}
              onChange={(e) => setTotalBalls(Number(e.target.value))}
              className="min-h-12 px-3 rounded-xl border border-[#c4c6cf] bg-[#f7f9fc] text-sm font-semibold"
            >
              {[8, 10, 12, 14, 16].map((m) => (
                <option key={m} value={m}>
                  {mm.totalBallsOption(m)}
                </option>
              ))}
            </select>
            <select
              aria-label={mm.targetCountAria}
              value={targetCount}
              onChange={(e) => setTargetCount(Number(e.target.value))}
              className="min-h-12 px-3 rounded-xl border border-[#c4c6cf] bg-[#f7f9fc] text-sm font-semibold"
            >
              {[3, 4, 5, 6].map((tCnt) => (
                <option key={tCnt} value={tCnt}>
                  {mm.targetCountOption(tCnt)}
                </option>
              ))}
            </select>
            <button
              type="button"
              data-testid="mot-start"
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

      <AutoDemoStage playing={demoState === 'playing'} className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-4 sm:p-6 shadow-studio space-y-4">
        <PauseOverlay
          visible={phase === 'PAUSED'}
          moduleTitle={mm.controlTitle}
          onResume={handlePauseToggle}
          onAbandon={handleAbandon}
          onReturnHome={handleReturnHomeSafe}
        />

        {phase !== 'SUMMARY' && (
          <div
            className={
              phase === 'PAUSED'
                ? 'hidden'
                : 'w-full aspect-[16/10] overflow-hidden rounded-xl border border-[#c4c6cf]/80 bg-[#f7f9fc]'
            }
          >
            <canvas
              ref={canvasRef}
              data-testid="mot-canvas"
              width={MOT_WORLD_W}
              height={MOT_WORLD_H}
              onPointerDown={handleCanvasPointerDown}
              className="w-full h-full block touch-none"
            />
          </div>
        )}

        {phase === 'RUNNING' && subPhase === 'QUERY' && demoState === 'idle' && (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={selectedIds.length !== targetCount}
              onPointerDown={handleConfirmQuery}
              className="btn-tactile min-h-12 px-6 rounded-xl bg-brand-secondary text-white font-semibold text-sm disabled:opacity-40"
            >
              {mm.confirmSelection(selectedIds.length, targetCount)}
            </button>
          </div>
        )}

        {phase === 'IDLE' && demoState === 'idle' && (
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[#74777f]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#FDBA74] border border-[#EA580C]" />
              {mm.legendTarget(targetCount)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#1E3A5F]" />
              {mm.legendDistractor(totalBalls - targetCount)}
            </span>
            <span>{mm.legendHint}</span>
          </div>
        )}

        {phase === 'SUMMARY' && lastSummary && (
          <SessionSummaryCard
            testId="mot-summary"
            qualityFlags={lastSummary.qualityFlags}
            onRestart={handleStart}
            onReturnHome={handleReturnHomeSafe}
            metrics={[
              {
                label: mm.summarySpeed,
                value: `${lastSummary.primaryMetricValue.toFixed(2)} px/s`,
                accent: 'primary',
              },
              {
                label: mm.summaryAccuracy,
                value:
                  lastSummary.accuracy !== null
                    ? `${Math.round(lastSummary.accuracy * 100)}%`
                    : 'N/A',
                accent: 'success',
              },
              {
                label: mm.badge(Number(lastSummary.metadata.totalBalls), Number(lastSummary.metadata.targetCount)),
                value: `${lastSummary.trials.filter((trial) => trial.isCorrect).length} / ${lastSummary.trials.length}`,
              },
              {
                label: mm.summaryInput,
                value: lastSummary.inputProfile,
              },
              {
                label: mm.summaryFinalSpeed,
                value: `${Number(lastSummary.metadata.finalSpeedPxPerSec ?? MOT_INITIAL_SPEED).toFixed(1)} px/s`,
              },
            ]}
          />
        )}
      </AutoDemoStage>

      <ModuleInfoAndHistory
        moduleId="mot"
        phase={phase}
        refreshTrigger={historyRefresh}
        onHistoryChanged={onSessionSaved}
      />
    </section>
  );
};
