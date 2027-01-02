import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { InputDevice } from '../../core/types';
import {
  applyFontScale,
  applyThemeMode,
  readInitialFontScale,
  readInitialThemeMode,
  type ThemeMode,
  type UiFontScale,
} from '../../core/preferences';
import { AutoDemoBanner } from '../../ui/AutoDemoBanner';
import { useI18n } from '../../i18n/context';
import { getW1Copy, type W1Copy } from './copy';
import {
  checkWarmupPassed,
  computePostMarkerSummary,
  DISTRACTOR_FIXATION_MS,
  DISTRACTOR_SHOWN_MS,
  evaluateResponse,
  generateBlockSpecs,
  generateTrialSpec,
  ITI_MS,
  layoutSignature,
  MARKER_THROTTLE_MS,
  MAX_REPLACEMENTS_PER_BLOCK,
  MAX_WARMUP_ATTEMPTS,
  PACED_CONFIRM_MS,
  PREP_MS,
  randomUint32Seed,
  RESPONSE_WINDOW_MS,
  summarizeResults,
  type BlockKey,
  type BlockSummary,
  type PaceMode,
  type PostMarkerSummary,
  type ResponseValue,
  type TrialResult,
  type TrialSpec,
} from './engine';
import { NeutralDistractorSvg, ShapeCellSvg } from './StimulusSvg';

type RunMode = 'full' | 'compare';
type ScreenPhase =
  | 'SETUP'
  | 'DEMO'
  | 'COUNTDOWN'
  | 'BLOCK_INTRO'
  | 'PREP_FIX'
  | 'PREP_DISTRACTOR'
  | 'ACTIVE'
  | 'WAIT_RECORDED'
  | 'FEEDBACK'
  | 'ITI'
  | 'TEACHING'
  | 'PAUSED'
  | 'REVIEW'
  | 'SUMMARY'
  | 'ABORTED';

const DEMO_SAMPLE_GRID = [
  { shape: 1, pattern: 1 },
  { shape: 2, pattern: 2 },
  { shape: 0, pattern: 0 }, // target: triangle + hatch
  { shape: 3, pattern: 1 },
  { shape: 1, pattern: 2 },
  { shape: 2, pattern: 0 },
] as const;

const DEMO_STEP_COUNT = 5;

interface CompareSnapshot {
  readonly pace: PaceMode;
  readonly seed: number;
  readonly elapsedSec: number;
  readonly summary: BlockSummary;
  readonly avgWaitMs: number;
}

const TARGET_SAMPLE = { shape: 0, pattern: 0 } as const;

function formatPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(1)}%`;
}

function formatMs(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${Math.round(value)} ms`;
}

function formatDeltaPct(value: number | null, copy: W1Copy): string {
  if (value === null || !Number.isFinite(value)) return copy.insufficientCompare;
  const sign = value > 0 ? '+' : '';
  return copy.deltaPoints(`${sign}${value.toFixed(1)}`);
}

function formatDeltaMs(value: number | null, copy: W1Copy): string {
  if (value === null || !Number.isFinite(value)) return copy.insufficient;
  const sign = value > 0 ? '+' : '';
  return `${sign}${Math.round(value)} ms`;
}

export interface W1PrototypeProps {
  readonly embedded?: boolean;
  readonly onReturnHome?: () => void;
}

export const W1Prototype: React.FC<W1PrototypeProps> = ({
  embedded = false,
  onReturnHome,
}) => {
  const { locale } = useI18n();
  const copy = useMemo(() => getW1Copy(locale), [locale]);
  const [theme, setTheme] = useState<ThemeMode>(() => readInitialThemeMode());
  const [fontScale, setFontScale] = useState<UiFontScale>(() => readInitialFontScale());
  const [runMode, setRunMode] = useState<RunMode>('compare');
  const [pace, setPace] = useState<PaceMode>('fixed');
  const [markerEnabled, setMarkerEnabled] = useState(false);

  const [phase, setPhase] = useState<ScreenPhase>('SETUP');
  const [countdownVal, setCountdownVal] = useState(3);
  const [seed, setSeed] = useState<number>(() => randomUint32Seed());
  const [currentBlock, setCurrentBlock] = useState<BlockKey>('warmup');
  const [warmupAttempt, setWarmupAttempt] = useState(0);
  const [queue, setQueue] = useState<TrialSpec[]>([]);
  const [cursor, setCursor] = useState(0);
  const [currentTrial, setCurrentTrial] = useState<TrialSpec | null>(null);
  const [lastFeedback, setLastFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [abortReason, setAbortReason] = useState<string>('');

  // In-memory only (W1 never writes to IndexedDB)
  const resultsByBlockRef = useRef<Record<BlockKey, TrialResult[]>>({
    warmup: [],
    B0: [],
    B1: [],
    B2: [],
    compare: [],
  });
  const replacementsRef = useRef<Record<BlockKey, number>>({
    warmup: 0,
    B0: 0,
    B1: 0,
    B2: 0,
    compare: 0,
  });
  const interruptedGroupsRef = useRef<Set<string>>(new Set());
  const seenSignaturesRef = useRef<Set<string>>(new Set());
  const runStartMsRef = useRef<number>(0);
  const totalWaitMsRef = useRef<number>(0);

  const [effort, setEffort] = useState<number | null>(null);
  const [interference, setInterference] = useState<number | null>(null);
  const [compareSnapshots, setCompareSnapshots] = useState<CompareSnapshot[]>([]);
  const [summaryVersion, setSummaryVersion] = useState(0);
  const [qualityLimited, setQualityLimited] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [demoStep, setDemoStep] = useState(0);
  const [demoFinished, setDemoFinished] = useState(false);

  const epochRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const activeStartMsRef = useRef<number | null>(null);
  const respondedRef = useRef(false);
  const currentMarkedRef = useRef(false);
  const currentMarkerTimeRef = useRef<number | null>(null);
  const lastMarkerAtRef = useRef<number>(-Infinity);
  const phaseRef = useRef<ScreenPhase>('SETUP');
  const nextAfterCountdownRef = useRef<(() => void) | null>(null);

  phaseRef.current = phase;

  useEffect(() => {
    if (!embedded) applyThemeMode(theme);
  }, [embedded, theme]);

  useEffect(() => {
    if (!embedded) applyFontScale(fontScale);
  }, [embedded, fontScale]);

  const clearAllTimers = useCallback(() => {
    epochRef.current += 1;
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const myEpoch = epochRef.current;
    const id = window.setTimeout(() => {
      if (epochRef.current !== myEpoch) return;
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  // Track visibility changes as quality limitation
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        if (
          phaseRef.current === 'PREP_FIX' ||
          phaseRef.current === 'PREP_DISTRACTOR' ||
          phaseRef.current === 'ACTIVE' ||
          phaseRef.current === 'WAIT_RECORDED' ||
          phaseRef.current === 'ITI'
        ) {
          setQualityLimited(true);
        }
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  const beginCountdown = useCallback(
    (onDone: () => void) => {
      clearAllTimers();
      nextAfterCountdownRef.current = onDone;
      setCountdownVal(3);
      setPhase('COUNTDOWN');
      schedule(() => {
        setCountdownVal(2);
        schedule(() => {
          setCountdownVal(1);
          schedule(() => {
            const cb = nextAfterCountdownRef.current;
            nextAfterCountdownRef.current = null;
            cb?.();
          }, 1000);
        }, 1000);
      }, 1000);
    },
    [clearAllTimers, schedule],
  );

  const advanceAfterBlock = useCallback(
    (finishedBlock: BlockKey) => {
      if (finishedBlock === 'compare') {
        const elapsedSec = Math.max(0.1, (performance.now() - runStartMsRef.current) / 1000);
        const rows = resultsByBlockRef.current.compare;
        const sum = summarizeResults('compare', rows, qualityLimited, 1);
        const avgWaitMs = rows.length > 0 ? totalWaitMsRef.current / rows.length : 0;
        setCompareSnapshots((prev) => [
          { pace, seed, elapsedSec, summary: sum, avgWaitMs },
          ...prev.slice(0, 5),
        ]);
        setSummaryVersion((v) => v + 1);
        setPhase('REVIEW');
        return;
      }
      if (finishedBlock === 'warmup') {
        const check = checkWarmupPassed(resultsByBlockRef.current.warmup);
        if (check.passed) {
          const b0Specs = generateBlockSpecs(seed, 'B0');
          setCurrentBlock('B0');
          setQueue(b0Specs);
          setCursor(0);
          setPhase('BLOCK_INTRO');
          return;
        }
        if (warmupAttempt + 1 < MAX_WARMUP_ATTEMPTS) {
          const nextAttempt = warmupAttempt + 1;
          setWarmupAttempt(nextAttempt);
          resultsByBlockRef.current.warmup = [];
          const retrySpecs = generateBlockSpecs(seed, 'warmup', nextAttempt);
          setNotice(copy.warmupRetry(check.totalCorrect, check.presentCorrect, check.absentCorrect));
          setQueue(retrySpecs);
          setCursor(0);
          setPhase('BLOCK_INTRO');
          return;
        }
        setAbortReason(copy.warmupAbort);
        setPhase('ABORTED');
        return;
      }
      if (finishedBlock === 'B0') {
        setPhase('TEACHING');
        return;
      }
      if (finishedBlock === 'B1') {
        const b2Specs = generateBlockSpecs(seed, 'B2');
        setCurrentBlock('B2');
        setQueue(b2Specs);
        setCursor(0);
        setPhase('BLOCK_INTRO');
        return;
      }
      // Finished B2
      setSummaryVersion((v) => v + 1);
      setPhase('REVIEW');
    },
    [pace, qualityLimited, seed, warmupAttempt],
  );

  const runTrial = useCallback(
    (spec: TrialSpec, specs: TrialSpec[], idx: number) => {
      clearAllTimers();
      setCurrentTrial(spec);
      respondedRef.current = false;
      currentMarkedRef.current = false;
      currentMarkerTimeRef.current = null;
      activeStartMsRef.current = null;
      setNotice(null);

      const startActive = () => {
        setPhase('ACTIVE');
        activeStartMsRef.current = performance.now();
        schedule(() => {
          if (respondedRef.current) return;
          respondedRef.current = true;
          const result: TrialResult = {
            spec,
            actualResponse: null,
            outcome: 'timeout',
            isCorrect: false,
            reactionTimeMs: null,
            inputDevice: null,
            interrupted: interruptedGroupsRef.current.has(`${spec.block}:g${spec.group}`),
            marked: currentMarkedRef.current,
            markerTimestampMs: currentMarkerTimeRef.current,
            pace,
          };
          resultsByBlockRef.current[spec.block].push(result);
          if (spec.block === 'warmup') {
            setLastFeedback({
              correct: false,
              text: copy.timeoutFeedback(spec.expectedResponse === 'present'),
            });
            setPhase('FEEDBACK');
            schedule(() => {
              if (idx + 1 < specs.length) {
                setCursor(idx + 1);
                runTrial(specs[idx + 1]!, specs, idx + 1);
              } else {
                advanceAfterBlock(spec.block);
              }
            }, 900);
          } else {
            setPhase('ITI');
            schedule(() => {
              if (idx + 1 < specs.length) {
                setCursor(idx + 1);
                runTrial(specs[idx + 1]!, specs, idx + 1);
              } else {
                advanceAfterBlock(spec.block);
              }
            }, ITI_MS);
          }
        }, RESPONSE_WINDOW_MS);
      };

      // §6.2 Distractor timing on k1 only
      if (spec.lag === 1 && spec.cue === 'D') {
        setPhase('PREP_FIX');
        schedule(() => {
          setPhase('PREP_DISTRACTOR');
          schedule(startActive, DISTRACTOR_SHOWN_MS);
        }, DISTRACTOR_FIXATION_MS);
      } else {
        setPhase('PREP_FIX');
        schedule(startActive, PREP_MS);
      }
    },
    [advanceAfterBlock, clearAllTimers, pace, schedule],
  );

  const handleStart = useCallback(() => {
    const newSeed = randomUint32Seed();
    setSeed(newSeed);
    setQualityLimited(false);
    setEffort(null);
    setInterference(null);
    setAbortReason('');
    setNotice(null);
    setWarmupAttempt(0);
    resultsByBlockRef.current = { warmup: [], B0: [], B1: [], B2: [], compare: [] };
    replacementsRef.current = { warmup: 0, B0: 0, B1: 0, B2: 0, compare: 0 };
    interruptedGroupsRef.current = new Set();
    seenSignaturesRef.current = new Set();
    totalWaitMsRef.current = 0;
    lastMarkerAtRef.current = -Infinity;

    const firstBlock: BlockKey = runMode === 'compare' ? 'compare' : 'warmup';
    const specs = generateBlockSpecs(newSeed, firstBlock, 0);
    seenSignaturesRef.current = new Set(specs.map((s) => layoutSignature(s.cells)));
    setCurrentBlock(firstBlock);
    setQueue(specs);
    setCursor(0);
    setPhase('BLOCK_INTRO');
  }, [runMode]);

  const handleBeginCurrentBlock = useCallback(() => {
    beginCountdown(() => {
      if (currentBlock === 'compare') {
        runStartMsRef.current = performance.now();
      }
      if (queue.length > 0) {
        runTrial(queue[cursor]!, queue, cursor);
      }
    });
  }, [beginCountdown, currentBlock, cursor, queue, runTrial]);

  const handleAnswer = useCallback(
    (resp: ResponseValue, device: InputDevice) => {
      if (phaseRef.current !== 'ACTIVE' || respondedRef.current || !currentTrial) return;
      const t1 = performance.now();
      const t0 = activeStartMsRef.current ?? t1;
      const rt = Math.max(0, t1 - t0);
      respondedRef.current = true;
      clearAllTimers();

      const ev = evaluateResponse(currentTrial.expectedResponse, resp, rt);
      const result: TrialResult = {
        spec: currentTrial,
        actualResponse: ev.storedResponse,
        outcome: ev.outcome,
        isCorrect: ev.isCorrect,
        reactionTimeMs: ev.storedRtMs,
        inputDevice: ev.outcome === 'timeout' ? null : device,
        interrupted: interruptedGroupsRef.current.has(`${currentTrial.block}:g${currentTrial.group}`),
        marked: currentMarkedRef.current,
        markerTimestampMs: currentMarkerTimeRef.current,
        pace,
      };
      resultsByBlockRef.current[currentTrial.block].push(result);

      if (currentTrial.block === 'warmup') {
        const msg =
          ev.outcome === 'early'
            ? copy.earlyFeedback
            : ev.isCorrect
              ? copy.correctFeedback(currentTrial.expectedResponse === 'present')
              : copy.wrongFeedback(currentTrial.expectedResponse === 'present');
        setLastFeedback({ correct: ev.isCorrect, text: msg });
        setPhase('FEEDBACK');
        schedule(() => {
          if (cursor + 1 < queue.length) {
            setCursor(cursor + 1);
            runTrial(queue[cursor + 1]!, queue, cursor + 1);
          } else {
            advanceAfterBlock(currentTrial.block);
          }
        }, 1100);
        return;
      }

      const waitMs =
        pace === 'fixed' ? Math.max(0, RESPONSE_WINDOW_MS - rt) : PACED_CONFIRM_MS;
      totalWaitMsRef.current += waitMs;
      setPhase('WAIT_RECORDED');
      schedule(() => {
        setPhase('ITI');
        schedule(() => {
          if (cursor + 1 < queue.length) {
            setCursor(cursor + 1);
            runTrial(queue[cursor + 1]!, queue, cursor + 1);
          } else {
            advanceAfterBlock(currentTrial.block);
          }
        }, ITI_MS);
      }, waitMs);
    },
    [advanceAfterBlock, clearAllTimers, currentTrial, cursor, pace, queue, runTrial, schedule],
  );

  const handleMarkDistraction = useCallback(() => {
    if (!markerEnabled || phaseRef.current !== 'ACTIVE' || respondedRef.current) return;
    if (currentBlock === 'warmup') return;
    const now = performance.now();
    if (now - lastMarkerAtRef.current < MARKER_THROTTLE_MS) return;
    lastMarkerAtRef.current = now;
    currentMarkedRef.current = true;
    currentMarkerTimeRef.current = now;
  }, [currentBlock, markerEnabled]);

  const handlePause = useCallback(() => {
    if (
      phaseRef.current !== 'PREP_FIX' &&
      phaseRef.current !== 'PREP_DISTRACTOR' &&
      phaseRef.current !== 'ACTIVE' &&
      phaseRef.current !== 'WAIT_RECORDED' &&
      phaseRef.current !== 'FEEDBACK' &&
      phaseRef.current !== 'ITI'
    ) {
      return;
    }
    clearAllTimers();
    if (currentTrial) {
      interruptedGroupsRef.current.add(`${currentTrial.block}:g${currentTrial.group}`);
      // Mark already-completed trials in the same group as interrupted for D/N comparison
      resultsByBlockRef.current[currentTrial.block] = resultsByBlockRef.current[currentTrial.block].map(
        (r) => (r.spec.group === currentTrial.group ? { ...r, interrupted: true } : r),
      );
    }
    setPhase('PAUSED');
  }, [clearAllTimers, currentTrial]);

  const handleResume = useCallback(() => {
    if (!currentTrial) {
      setPhase('SETUP');
      return;
    }
    // If current trial was unanswered, replace it preserving cue/lag/presence (§6.2)
    let nextQueue = queue;
    if (!respondedRef.current && currentBlock !== 'warmup') {
      const nextRep = replacementsRef.current[currentBlock] + 1;
      replacementsRef.current[currentBlock] = nextRep;
      if (nextRep > MAX_REPLACEMENTS_PER_BLOCK) {
        setAbortReason(copy.replacementAbort);
        setPhase('ABORTED');
        return;
      }
      const replaced = generateTrialSpec(
        seed,
        currentBlock,
        currentTrial.ordinal,
        currentTrial.group,
        currentTrial.lag,
        currentTrial.cue,
        currentTrial.presence,
        nextRep,
        seenSignaturesRef.current,
        currentTrial.fallbackUsed,
      );
      nextQueue = [...queue];
      nextQueue[cursor] = replaced;
      setQueue(nextQueue);
    }

    const startIdx = respondedRef.current ? cursor + 1 : cursor;
    beginCountdown(() => {
      if (startIdx < nextQueue.length) {
        setCursor(startIdx);
        runTrial(nextQueue[startIdx]!, nextQueue, startIdx);
      } else {
        advanceAfterBlock(currentBlock);
      }
    });
  }, [advanceAfterBlock, beginCountdown, currentBlock, currentTrial, cursor, queue, runTrial, seed]);

  const handleStopToSetup = useCallback(() => {
    clearAllTimers();
    nextAfterCountdownRef.current = null;
    setCurrentTrial(null);
    setDemoFinished(false);
    setPhase('SETUP');
  }, [clearAllTimers]);

  const startDemo = useCallback(() => {
    clearAllTimers();
    setDemoStep(0);
    setDemoFinished(false);
    setPhase('DEMO');
    const stepMs = 2400;
    for (let s = 1; s < DEMO_STEP_COUNT; s += 1) {
      schedule(() => {
        setDemoStep(s);
        if (s === DEMO_STEP_COUNT - 1) {
          setDemoFinished(true);
        }
      }, s * stepMs);
    }
  }, [clearAllTimers, schedule]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape') {
        if (phaseRef.current === 'DEMO') {
          handleStopToSetup();
        } else if (phaseRef.current === 'PAUSED') {
          handleResume();
        } else if (
          phaseRef.current === 'PREP_FIX' ||
          phaseRef.current === 'PREP_DISTRACTOR' ||
          phaseRef.current === 'ACTIVE' ||
          phaseRef.current === 'WAIT_RECORDED' ||
          phaseRef.current === 'FEEDBACK' ||
          phaseRef.current === 'ITI'
        ) {
          handlePause();
        }
        return;
      }
      if (phaseRef.current !== 'ACTIVE') return;
      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleAnswer('absent', 'keyboard');
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleAnswer('present', 'keyboard');
      } else if (e.code === 'KeyM') {
        handleMarkDistraction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAnswer, handleMarkDistraction, handlePause, handleResume]);

  const summaries = useMemo(() => {
    void summaryVersion;
    const b0 = summarizeResults('B0', resultsByBlockRef.current.B0, qualityLimited, 2);
    const mainRows = [...resultsByBlockRef.current.B1, ...resultsByBlockRef.current.B2];
    const main = summarizeResults('B1', mainRows, qualityLimited, 4);
    const compare = summarizeResults('compare', resultsByBlockRef.current.compare, qualityLimited, 1);
    const post: PostMarkerSummary = computePostMarkerSummary(
      runMode === 'compare'
        ? [resultsByBlockRef.current.compare]
        : [resultsByBlockRef.current.B1, resultsByBlockRef.current.B2],
      markerEnabled,
      runMode === 'compare' ? compare.inputProfile : main.inputProfile,
      qualityLimited,
    );
    return { b0, main, compare, post };
  }, [markerEnabled, qualityLimited, runMode, summaryVersion]);

  const blockTitle = (b: BlockKey) => copy.blockTitle(b, pace);

  return (
    <div className={embedded ? 'flex flex-col space-y-4' : 'min-h-screen bg-studio-canvas text-[#191c1e] flex flex-col'}>
      {/* Top Bar (standalone only; embedded mode reuses VisioCortex Layout header) */}
      {!embedded && (
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#c4c6cf]/70 px-3 sm:px-6 py-2.5">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold whitespace-nowrap">
              {copy.prototypeBadge}
            </span>
            <h1 className="text-sm sm:text-base font-bold text-brand-primary truncate">
              {copy.standaloneTitle}
            </h1>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setTheme((v) => (v === 'light' ? 'dark' : 'light'))}
              className="btn-tactile min-h-12 px-3 rounded-lg bg-[#f2f4f7] text-xs font-semibold"
              data-testid="w1-theme-toggle"
            >
              {theme === 'light' ? copy.themeDark : copy.themeLight}
            </button>
            <select
              aria-label={copy.fontSizeAria}
              value={fontScale}
              onChange={(e) => setFontScale(e.target.value as UiFontScale)}
              className="min-h-12 px-2.5 rounded-lg bg-[#f2f4f7] text-xs font-semibold border border-[#c4c6cf]/60"
              data-testid="w1-font-scale"
            >
              <option value="normal">{copy.fontNormal}</option>
              <option value="large">{copy.fontLarge}</option>
              <option value="xlarge">{copy.fontXLarge}</option>
            </select>
            <a
              href={window.location.pathname}
              className="btn-tactile min-h-12 px-3 inline-flex items-center rounded-lg bg-[#f2f4f7] text-xs font-semibold"
            >
              {copy.returnMain}
            </a>
          </div>
        </div>
      </header>
      )}
      {embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-[#d5e3ff] text-[#001c3b] text-xs font-bold whitespace-nowrap">
              {copy.prototypeBadge}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-brand-primary truncate">
              {copy.embeddedTitle}
            </h1>
          </div>
          {onReturnHome && (
            <button
              type="button"
              onClick={onReturnHome}
              className="btn-tactile min-h-12 px-4 rounded-xl bg-[#f2f4f7] hover:bg-[#e6e8eb] text-brand-primary text-xs sm:text-sm font-semibold"
            >
              {copy.returnDashboard}
            </button>
          )}
        </div>
      )}

      <main className={embedded ? 'w-full max-w-4xl mx-auto flex flex-col justify-center' : 'flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-2.5 sm:py-4 flex flex-col justify-center'}>
        {phase === 'SETUP' && (
          <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-4 sm:p-6 shadow-studio space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#43655a]">{copy.setupEyebrow}</p>
              <h2 className="text-lg sm:text-xl font-bold text-brand-primary">
                {copy.setupHeading}
              </h2>
              <p className="text-xs sm:text-sm text-[#43474e]">
                {copy.setupSub}
              </p>
            </div>

            <div className="flex items-center gap-4 p-3 rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/60">
              <div className="bg-white rounded-lg p-1.5 border border-[#c4c6cf]/60 shrink-0">
                <ShapeCellSvg cell={TARGET_SAMPLE} size={52} />
              </div>
              <div className="text-xs sm:text-sm space-y-1">
                <div className="font-bold">{copy.targetTitle}</div>
                <div className="text-[#43474e]">
                  {copy.targetHintPrefix}<strong>{copy.absentKey}</strong> / <strong>{copy.presentKey}</strong>{copy.targetHintSuffix}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <div className="text-xs font-bold">{copy.flowLabel}</div>
                <button
                  type="button"
                  onClick={() => setRunMode('compare')}
                  aria-pressed={runMode === 'compare'}
                  data-testid="w1-mode-compare"
                  className={`w-full text-left p-3 rounded-xl border text-xs sm:text-sm ${
                    runMode === 'compare'
                      ? 'border-[#1e3a5f] bg-[#d5e3ff]/40 font-semibold'
                      : 'border-[#c4c6cf]/70'
                  }`}
                >
                  <div>{copy.compareModeTitle}</div>
                  <div className="text-xs text-[#43474e]">{copy.compareModeDesc}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setRunMode('full')}
                  aria-pressed={runMode === 'full'}
                  data-testid="w1-mode-full"
                  className={`w-full text-left p-3 rounded-xl border text-xs sm:text-sm ${
                    runMode === 'full'
                      ? 'border-[#1e3a5f] bg-[#d5e3ff]/40 font-semibold'
                      : 'border-[#c4c6cf]/70'
                  }`}
                >
                  <div>{copy.fullModeTitle}</div>
                  <div className="text-xs text-[#43474e]">{copy.fullModeDesc}</div>
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold">{copy.paceLabel}</div>
                <button
                  type="button"
                  onClick={() => setPace('fixed')}
                  aria-pressed={pace === 'fixed'}
                  data-testid="w1-pace-fixed"
                  className={`w-full text-left p-3 rounded-xl border text-xs sm:text-sm ${
                    pace === 'fixed'
                      ? 'border-[#1e3a5f] bg-[#d5e3ff]/40 font-semibold'
                      : 'border-[#c4c6cf]/70'
                  }`}
                >
                  <div>{copy.fixedPaceTitle}</div>
                  <div className="text-xs text-[#43474e]">{copy.fixedPaceDesc}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPace('paced')}
                  aria-pressed={pace === 'paced'}
                  data-testid="w1-pace-paced"
                  className={`w-full text-left p-3 rounded-xl border text-xs sm:text-sm ${
                    pace === 'paced'
                      ? 'border-[#1e3a5f] bg-[#d5e3ff]/40 font-semibold'
                      : 'border-[#c4c6cf]/70'
                  }`}
                >
                  <div>{copy.pacedPaceTitle}</div>
                  <div className="text-xs text-[#43474e]">{copy.pacedPaceDesc}</div>
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/60 cursor-pointer text-xs sm:text-sm">
              <input
                type="checkbox"
                checked={markerEnabled}
                onChange={(e) => setMarkerEnabled(e.target.checked)}
                data-testid="w1-marker-toggle"
                className="mt-1 h-4 w-4"
              />
              <span>
                <strong>{copy.markerToggleTitle}</strong>{copy.markerToggleDesc}
              </span>
            </label>

            <div className="p-3 rounded-xl bg-[#f2f4f7] text-xs text-[#43474e] leading-relaxed">
              {copy.safetyNote}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleStart}
                data-testid="w1-start-btn"
                className="btn-tactile flex-1 min-h-12 rounded-xl bg-[#1e3a5f] text-white font-bold text-sm sm:text-base"
              >
                {copy.startBtn}
              </button>
              <button
                type="button"
                onClick={startDemo}
                data-testid="btn-auto-demo"
                className="btn-tactile min-h-12 px-5 rounded-xl bg-[#eef7f4] hover:bg-[#dceee8] border border-[#43655a]/40 text-[#002019] font-bold text-sm sm:text-base"
              >
                {copy.autoDemoBtn}
              </button>
            </div>

            {compareSnapshots.length > 0 && (
              <div className="pt-3 border-t border-[#c4c6cf]/60 space-y-2">
                <div className="text-xs font-bold">{copy.compareHistoryTitle}</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse tabular-nums">
                    <thead>
                      <tr className="border-b border-[#c4c6cf]/60 text-left">
                        <th className="py-1.5 pr-2">{copy.tblPace}</th>
                        <th className="py-1.5 px-2">{copy.tblElapsed}</th>
                        <th className="py-1.5 px-2">{copy.tblAcc}</th>
                        <th className="py-1.5 px-2">{copy.tblMedianRt}</th>
                        <th className="py-1.5 px-2">{copy.tblAvgWait}</th>
                        <th className="py-1.5 pl-2">{copy.tblEarlyTimeout}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {compareSnapshots.map((s, idx) => (
                        <tr key={idx} className="border-b border-[#c4c6cf]/40">
                          <td className="py-1.5 pr-2 font-semibold">{s.pace}</td>
                          <td className="py-1.5 px-2">{s.elapsedSec.toFixed(1)} s</td>
                          <td className="py-1.5 px-2">{formatPct(s.summary.accuracy)}</td>
                          <td className="py-1.5 px-2">{formatMs(s.summary.medianRtMs)}</td>
                          <td className="py-1.5 px-2">{Math.round(s.avgWaitMs)} ms</td>
                          <td className="py-1.5 pl-2">{s.summary.early} / {s.summary.timeout}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {phase === 'DEMO' && (() => {
          const step = copy.demoSteps[demoStep] ?? copy.demoSteps[0]!;
          return (
            <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-4 sm:p-5 shadow-studio space-y-4">
              <AutoDemoBanner
                visible
                isFinished={demoFinished}
                stepLabel={step.label}
                caption={step.caption}
                onReplay={startDemo}
                onStop={handleStopToSetup}
              />
              <div className="min-h-[200px] sm:min-h-[230px] flex items-center justify-center rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/60 p-4">
                {step.view === 'legend' && (
                  <div className="flex flex-col items-center gap-2 text-center">
                    <div className="bg-white rounded-xl p-3 border-2 border-[#1e3a5f]">
                      <ShapeCellSvg cell={TARGET_SAMPLE} size={64} />
                    </div>
                    <span className="text-sm font-bold text-brand-primary">{copy.targetLabel}</span>
                  </div>
                )}
                {step.view === 'fix' && (
                  <div className="text-4xl font-bold text-[#43474e]">+</div>
                )}
                {step.view === 'distractor' && (
                  <div className="flex flex-col items-center gap-2">
                    <NeutralDistractorSvg />
                    <span className="text-xs text-[#43474e]">{copy.neutralLabel}</span>
                  </div>
                )}
                {step.view === 'grid' && (
                  <div className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full max-w-[300px] sm:max-w-[340px]">
                    {DEMO_SAMPLE_GRID.map((cell, idx) => {
                      const isTarget = cell.shape === 0 && cell.pattern === 0;
                      return (
                        <div
                          key={idx}
                          className={`aspect-square flex items-center justify-center rounded-xl bg-white ${
                            isTarget
                              ? 'border-2 border-[#43655a] ring-4 ring-[#c5ebdd]'
                              : 'border border-[#c4c6cf]/70'
                          }`}
                        >
                          <ShapeCellSvg cell={cell} size={48} />
                        </div>
                      );
                    })}
                  </div>
                )}
                {step.view === 'recorded' && (
                  <div className="text-base font-bold text-[#43655a]">{copy.recordedLabel}</div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="min-h-12 rounded-xl bg-[#f2f4f7] border border-[#c4c6cf] flex items-center justify-center font-bold text-sm opacity-70">
                  {copy.btnAbsent}
                </div>
                <div
                  className={`min-h-12 rounded-xl flex items-center justify-center font-bold text-sm ${
                    step.view === 'grid'
                      ? 'bg-[#1e3a5f] text-white ring-4 ring-[#c5ebdd]'
                      : 'bg-[#1e3a5f] text-white opacity-70'
                  }`}
                >
                  {copy.btnPresent}
                </div>
              </div>
            </div>
          );
        })()}

        {phase === 'BLOCK_INTRO' && (
          <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-6 shadow-studio text-center space-y-4">
            <h2 className="text-xl font-bold text-brand-primary">{blockTitle(currentBlock)}</h2>
            {notice && (
              <div className="p-3 rounded-xl bg-amber-50 text-amber-900 text-xs sm:text-sm">
                {notice}
              </div>
            )}
            <p className="text-sm text-[#43474e]">
              {copy.blockIntroDesc(currentBlock, pace)}
            </p>
            <div className="inline-flex items-center gap-3 p-3 rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/60">
              <ShapeCellSvg cell={TARGET_SAMPLE} size={44} />
              <span className="text-xs font-semibold">{copy.targetLabel}</span>
            </div>
            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleBeginCurrentBlock}
                data-testid="w1-block-start-btn"
                className="btn-tactile min-h-12 px-6 rounded-xl bg-[#1e3a5f] text-white font-bold"
              >
                {copy.startBlockBtn}
              </button>
              <button
                type="button"
                onClick={handleStopToSetup}
                className="btn-tactile min-h-12 px-5 rounded-xl bg-[#f2f4f7] font-semibold text-sm"
              >
                {copy.stopAndReturnBtn}
              </button>
            </div>
          </div>
        )}

        {phase === 'TEACHING' && (
          <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-6 shadow-studio space-y-4 text-center">
            <span className="inline-block px-3 py-1 rounded-full bg-[#c5ebdd] text-[#002019] text-xs font-bold">
              {copy.teachingBadge}
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-brand-primary">
              {copy.teachingHeading}
            </h2>
            <p className="text-xs sm:text-sm text-[#43474e]">
              {copy.teachingDesc}
            </p>
            <div className="inline-flex items-center gap-3 p-3 rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/60">
              <ShapeCellSvg cell={TARGET_SAMPLE} size={48} />
              <span className="text-xs sm:text-sm font-semibold">{copy.teachingTargetSample}</span>
            </div>
            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  const b1Specs = generateBlockSpecs(seed, 'B1');
                  setCurrentBlock('B1');
                  setQueue(b1Specs);
                  setCursor(0);
                  setPhase('BLOCK_INTRO');
                }}
                data-testid="w1-teaching-confirm"
                className="btn-tactile min-h-12 px-6 rounded-xl bg-[#1e3a5f] text-white font-bold"
              >
                {copy.teachingConfirmBtn}
              </button>
              <button
                type="button"
                onClick={handleStopToSetup}
                className="btn-tactile min-h-12 px-5 rounded-xl bg-[#f2f4f7] font-semibold text-sm"
              >
                {copy.stopBtn}
              </button>
            </div>
          </div>
        )}

        {phase === 'COUNTDOWN' && (
          <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-12 shadow-studio text-center space-y-2">
            <div className="text-sm text-[#43474e]">{copy.countdownLabel}</div>
            <div className="text-6xl font-bold text-brand-primary tabular-nums">{countdownVal}</div>
          </div>
        )}

        {(phase === 'PREP_FIX' ||
          phase === 'PREP_DISTRACTOR' ||
          phase === 'ACTIVE' ||
          phase === 'WAIT_RECORDED' ||
          phase === 'FEEDBACK' ||
          phase === 'ITI') && (
          <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-3 sm:p-4 shadow-studio space-y-2.5 sm:space-y-3">
            {/* Progress & Controls */}
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
              <div className="font-semibold text-brand-primary">
                {blockTitle(currentBlock)} ·{' '}
                <span className="tabular-nums">
                  {cursor + 1} / {queue.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {markerEnabled && currentBlock !== 'warmup' && (
                  <button
                    type="button"
                    onClick={handleMarkDistraction}
                    disabled={phase !== 'ACTIVE'}
                    data-testid="w1-mark-btn"
                    className="btn-tactile min-h-12 px-3 rounded-lg bg-[#f2f4f7] disabled:opacity-40 text-xs font-semibold"
                  >
                    {copy.markDistractionBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePause}
                  data-testid="w1-pause-btn"
                  className="btn-tactile min-h-12 px-3 rounded-lg bg-[#f2f4f7] text-xs font-semibold"
                >
                  {copy.pauseBtn}
                </button>
                <button
                  type="button"
                  onClick={handleStopToSetup}
                  className="btn-tactile min-h-12 px-3 rounded-lg bg-[#ffdad6] text-[#ba1a1a] text-xs font-semibold"
                >
                  {copy.stopBtn}
                </button>
              </div>
            </div>

            {/* Rule reminder (B2 removes strategy text, retains rule & target) */}
            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/50">
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <ShapeCellSvg cell={TARGET_SAMPLE} size={28} />
                <span className="font-semibold">
                  {currentBlock === 'B1' ? copy.ruleGuided : copy.rulePlain}
                </span>
              </div>
              <div className="text-xs text-[#43474e] tabular-nums shrink-0">
                {pace}
              </div>
            </div>

            {/* Stimulus Stage */}
            <div
              className="min-h-[168px] sm:min-h-[196px] flex items-center justify-center rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/60 p-2 sm:p-3"
              data-testid="w1-stage"
            >
              {phase === 'PREP_FIX' && (
                <div className="text-3xl font-bold text-[#43474e]" aria-label={copy.fixationAria}>
                  +
                </div>
              )}
              {phase === 'PREP_DISTRACTOR' && <NeutralDistractorSvg />}
              {phase === 'ACTIVE' && currentTrial && (
                <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full max-w-[270px] sm:max-w-[330px]">
                  {currentTrial.cells.map((cell, idx) => (
                    <div
                      key={idx}
                      className="aspect-square flex items-center justify-center rounded-xl bg-white border border-[#c4c6cf]/70"
                    >
                      <ShapeCellSvg cell={cell} size={48} />
                    </div>
                  ))}
                </div>
              )}
              {phase === 'WAIT_RECORDED' && (
                <div className="text-sm font-semibold text-[#43655a]">{copy.recordedLabel}</div>
              )}
              {phase === 'ITI' && <div className="h-6" />}
              {phase === 'FEEDBACK' && lastFeedback && (
                <div
                  className={`text-sm sm:text-base font-bold px-4 py-3 rounded-xl ${
                    lastFeedback.correct
                      ? 'bg-[#c5ebdd] text-[#002019]'
                      : 'bg-[#ffdad6] text-[#410002]'
                  }`}
                >
                  {lastFeedback.text}
                </div>
              )}
            </div>

            {/* Response Buttons (>= 48 CSS px height) */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={phase !== 'ACTIVE'}
                data-testid="w1-btn-absent"
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  e.preventDefault();
                  handleAnswer('absent', e.pointerType === 'touch' ? 'touch' : 'mouse');
                }}
                onClick={(e) => {
                  handleAnswer('absent', e.detail === 0 ? 'keyboard' : 'mouse');
                }}
                className="btn-tactile min-h-14 rounded-xl bg-[#f2f4f7] hover:bg-[#e2e5ea] disabled:opacity-45 border border-[#c4c6cf] font-bold text-sm sm:text-base"
              >
                {copy.btnAbsent}
              </button>
              <button
                type="button"
                disabled={phase !== 'ACTIVE'}
                data-testid="w1-btn-present"
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  e.preventDefault();
                  handleAnswer('present', e.pointerType === 'touch' ? 'touch' : 'mouse');
                }}
                onClick={(e) => {
                  handleAnswer('present', e.detail === 0 ? 'keyboard' : 'mouse');
                }}
                className="btn-tactile min-h-14 rounded-xl bg-[#1e3a5f] hover:bg-[#022448] disabled:opacity-45 text-white font-bold text-sm sm:text-base"
              >
                {copy.btnPresent}
              </button>
            </div>
          </div>
        )}

        {phase === 'PAUSED' && (
          <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-6 shadow-studio text-center space-y-4">
            <h2 className="text-xl font-bold text-brand-primary">{copy.pausedTitle}</h2>
            <p className="text-xs sm:text-sm text-[#43474e]">
              {copy.pausedDesc}
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <button
                type="button"
                onClick={handleResume}
                data-testid="w1-resume-btn"
                className="btn-tactile min-h-12 px-6 rounded-xl bg-[#1e3a5f] text-white font-bold"
              >
                {copy.resumeBtn}
              </button>
              <button
                type="button"
                onClick={handleStopToSetup}
                className="btn-tactile min-h-12 px-5 rounded-xl bg-[#ffdad6] text-[#ba1a1a] font-semibold"
              >
                {copy.abandonBtn}
              </button>
            </div>
          </div>
        )}

        {phase === 'ABORTED' && (
          <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-6 shadow-studio text-center space-y-4">
            <h2 className="text-lg font-bold text-[#ba1a1a]">{copy.abortedTitle}</h2>
            <p className="text-sm text-[#43474e]">{abortReason}</p>
            <button
              type="button"
              onClick={handleStopToSetup}
              className="btn-tactile min-h-12 px-6 rounded-xl bg-[#1e3a5f] text-white font-bold"
            >
              {copy.backToSetupBtn}
            </button>
          </div>
        )}

        {phase === 'REVIEW' && (
          <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-5 sm:p-6 shadow-studio space-y-5">
            <h2 className="text-lg font-bold text-brand-primary">{copy.reviewTitle}</h2>
            <div className="space-y-2">
              <div className="text-xs sm:text-sm font-semibold">{copy.effortLabel}</div>
              <div className="grid grid-cols-6 sm:grid-cols-11 gap-1.5">
                {Array.from({ length: 11 }, (_, v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={effort === v}
                    onClick={() => setEffort(v)}
                    className={`min-h-12 rounded-lg border text-xs font-bold ${
                      effort === v
                        ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                        : 'border-[#c4c6cf]/70'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-xs sm:text-sm font-semibold">{copy.interferenceLabel}</div>
              <div className="grid grid-cols-6 sm:grid-cols-11 gap-1.5">
                {Array.from({ length: 11 }, (_, v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={interference === v}
                    onClick={() => setInterference(v)}
                    className={`min-h-12 rounded-lg border text-xs font-bold ${
                      interference === v
                        ? 'bg-[#43655a] text-white border-[#43655a]'
                        : 'border-[#c4c6cf]/70'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPhase('SUMMARY')}
                data-testid="w1-view-summary-btn"
                className="btn-tactile min-h-12 flex-1 rounded-xl bg-[#1e3a5f] text-white font-bold"
              >
                {copy.viewSummaryBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEffort(null);
                  setInterference(null);
                  setPhase('SUMMARY');
                }}
                className="btn-tactile min-h-12 px-5 rounded-xl bg-[#f2f4f7] font-semibold text-sm"
              >
                {copy.skipBtn}
              </button>
            </div>
          </div>
        )}

        {phase === 'SUMMARY' && (() => {
          const activeSum = runMode === 'compare' ? summaries.compare : summaries.main;
          return (
            <div className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-4 sm:p-6 shadow-studio space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-brand-primary">
                    {copy.summaryTitle(pace, activeSum.inputProfile)}
                  </h2>
                  <p className="text-xs text-[#43474e]">
                    {copy.summaryMeta(seed)}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                  {copy.unsavedBadge}
                </span>
              </div>

              {/* Layer 1: Task performance */}
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-brand-primary">{copy.layer1Title(runMode === 'compare')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs sm:text-sm tabular-nums">
                  <div className="p-3 rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/60">
                    <div className="opacity-75">{copy.accuracyLabel}</div>
                    <div className="text-lg font-bold">
                      {activeSum.correct} / {activeSum.total} ({formatPct(activeSum.accuracy)})
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/60">
                    <div className="opacity-75">{copy.medianRtLabel}</div>
                    <div className="text-lg font-bold">
                      {activeSum.medianRtMs === null
                        ? copy.noValidRt
                        : `${formatMs(activeSum.medianRtMs)} ${copy.rtCountSuffix(activeSum.validCorrectRtCount)}`}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#f7f9fc] border border-[#c4c6cf]/60">
                    <div className="opacity-75">{copy.otherResponsesLabel}</div>
                    <div className="font-semibold mt-1">
                      {copy.otherResponsesText(activeSum.errors, activeSum.early, activeSum.timeout)}
                    </div>
                  </div>
                </div>
                {runMode === 'full' && (
                  <p className="text-xs text-[#43474e] tabular-nums">
                    {copy.b0BaselineNote(summaries.b0.correct, summaries.b0.total, formatPct(summaries.b0.accuracy), formatMs(summaries.b0.medianRtMs))}
                  </p>
                )}
              </section>

              {/* Layer 2: D - N Comparison */}
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-brand-primary">{copy.layer2Title}</h3>
                {activeSum.comparisonSuppressedReason !== 'none' && (
                  <div className="p-2.5 rounded-lg bg-amber-50 text-amber-900 text-xs">
                    {activeSum.comparisonSuppressedReason === 'mixed_input' && copy.suppressedMixed}
                    {activeSum.comparisonSuppressedReason === 'quality_limited' && copy.suppressedQuality}
                    {activeSum.comparisonSuppressedReason === 'interrupted_group' && copy.suppressedInterrupted}
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse tabular-nums">
                    <thead>
                      <tr className="border-b border-[#c4c6cf]/70 text-left">
                        <th className="py-2 pr-2">{copy.tblPosition}</th>
                        <th className="py-2 px-2">{copy.tblGroupD}</th>
                        <th className="py-2 px-2">{copy.tblGroupN}</th>
                        <th className="py-2 pl-2">{copy.tblDelta}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeSum.comparisons.map((c) => (
                        <tr key={c.lag} className="border-b border-[#c4c6cf]/40">
                          <td className="py-2 pr-2 font-semibold">{copy.trialPosition(c.lag)}</td>
                          <td className="py-2 px-2">
                            {c.dCorrect}/{c.dN}, {formatMs(c.dMedianRtMs)}
                          </td>
                          <td className="py-2 px-2">
                            {c.nCorrect}/{c.nN}, {formatMs(c.nMedianRtMs)}
                          </td>
                          <td className="py-2 pl-2">
                            {formatDeltaPct(c.deltaAccPct, copy)}, {formatDeltaMs(c.deltaRtMs, copy)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Layer 3: Self-review & marker */}
              <section className="space-y-1.5 text-xs sm:text-sm">
                <h3 className="text-sm font-bold text-brand-primary">{copy.layer3Title}</h3>
                {!summaries.post.markerEnabled ? (
                  <p>{copy.markerDisabled}</p>
                ) : summaries.post.markerCount === 0 ? (
                  <p>{copy.markerZero}</p>
                ) : (
                  <div className="space-y-1">
                    <p>
                      {copy.markerSummary(summaries.post.markerCount, summaries.post.postN, summaries.post.postCorrect, formatPct(summaries.post.postAccuracy))}
                    </p>
                    <p className="text-xs text-[#43474e]">
                      {copy.markerPaired(summaries.post.pairedN, summaries.post.pairedRTN)}
                      {summaries.post.postMarkedAccuracyDelta === null
                        ? copy.markerPairedInsufficient
                        : copy.markerPairedDelta(formatDeltaPct(summaries.post.postMarkedAccuracyDelta, copy), formatDeltaMs(summaries.post.postMarkedRTDeltaMs, copy))}
                    </p>
                  </div>
                )}
                <p>
                  {copy.selfReviewLine(effort === null ? copy.unrated : `${effort}/10`, interference === null ? copy.unrated : `${interference}/10`)}
                </p>
              </section>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                {runMode === 'compare' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPace((p) => (p === 'fixed' ? 'paced' : 'fixed'));
                      setPhase('SETUP');
                    }}
                    className="btn-tactile min-h-12 flex-1 rounded-xl bg-[#43655a] text-white font-bold"
                  >
                    {copy.switchPaceRetry(pace === 'fixed' ? 'paced' : 'fixed')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStopToSetup}
                  className="btn-tactile min-h-12 px-6 rounded-xl bg-[#1e3a5f] text-white font-bold"
                >
                  {copy.backToSetupBtn}
                </button>
              </div>
            </div>
          );
        })()}
      </main>
    </div>
  );
};
