/**
 * 程式名稱：View.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:31
 * 程式用途：依 Stitch Focus Arena 設計實作 RSVP 速讀介面，支援隨時暫停、放棄與返回主畫面
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FrameClock } from '../../core/clock';
import { DEMO_TIME_SCALE, DemoScheduler } from '../../core/demoRunner';
import { classifyPointerEvent, computeInputProfile, InputTracker } from '../../core/input';
import { SessionStateMachine } from '../../core/stateMachine';
import type { SessionPhase, SessionRecord, TrialRecord } from '../../core/types';
import { useI18n } from '../../i18n/context';
import { MESSAGES_BY_LOCALE } from '../../i18n/context';
import { db } from '../../storage/db';
import { AutoDemoBanner, AutoDemoStage } from '../../ui/AutoDemoBanner';
import { ModuleInfoAndHistory } from '../../ui/ModuleInfoAndHistory';
import { PauseOverlay } from '../../ui/PauseOverlay';
import { SessionControlBar } from '../../ui/SessionControlBar';
import { SessionSummaryCard } from '../../ui/SessionSummaryCard';
import {
  ALL_BUILTIN_PASSAGES,
  computeTokenDurationMs,
  finalizeRsvpSession,
  tokenizeRsvpText,
  type RsvpToken,
} from './engine';

export interface RsvpViewProps {
  readonly onPhaseChange: (phase: SessionPhase) => void;
  readonly onSessionSaved?: () => void;
  readonly onReturnHome: () => void;
}

export const RsvpView: React.FC<RsvpViewProps> = ({
  onPhaseChange,
  onSessionSaved,
  onReturnHome,
}) => {
  const { locale, t } = useI18n();
  const mr = t.modules.rsvp;
  const [sourceMode, setSourceMode] = useState<'builtin' | 'custom'>('builtin');
  const [passageId, setPassageId] = useState(
    () => ALL_BUILTIN_PASSAGES.find((p) => p.language === locale)?.id ?? ALL_BUILTIN_PASSAGES[0]!.id,
  );
  const [customText, setCustomText] = useState(() => mr.defaultCustomText);
  const [wpm, setWpm] = useState(350);
  const [phase, setPhase] = useState<SessionPhase>('IDLE');
  const [tokens, setTokens] = useState<RsvpToken[]>([]);
  const [tokenIdx, setTokenIdx] = useState(0);
  const [inQuiz, setInQuiz] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [lastSummary, setLastSummary] = useState<SessionRecord | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const [demoState, setDemoState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [demoCaption, setDemoCaption] = useState('');
  const [demoStepLabel, setDemoStepLabel] = useState('');
  const [demoTokens, setDemoTokens] = useState<RsvpToken[]>([]);
  const [demoTokenIdx, setDemoTokenIdx] = useState(0);
  const [demoQuizStage, setDemoQuizStage] = useState<'reading' | 'quiz' | 'answered'>('reading');

  const smRef = useRef<SessionStateMachine | null>(null);
  const clockRef = useRef<FrameClock | null>(null);
  const inputRef = useRef<InputTracker | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef('');
  const tokensRef = useRef<RsvpToken[]>([]);
  const tokenIdxRef = useRef(0);
  const inQuizRef = useRef(false);
  const wpmRef = useRef(wpm);
  const demoSchedulerRef = useRef<DemoScheduler | null>(null);
  const demoStateRef = useRef<'idle' | 'playing' | 'done'>('idle');
  demoStateRef.current = demoState;

  wpmRef.current = wpm;
  inQuizRef.current = inQuiz;

  const activePassage = useMemo(
    () => ALL_BUILTIN_PASSAGES.find((p) => p.id === passageId) ?? ALL_BUILTIN_PASSAGES[0]!,
    [passageId],
  );

  useEffect(() => {
    if (phase !== 'IDLE' || demoState !== 'idle') return;
    const matched = ALL_BUILTIN_PASSAGES.find((p) => p.language === locale);
    if (matched) {
      setPassageId(matched.id);
    }
    const defaults = Object.values(MESSAGES_BY_LOCALE).map((m) => m.modules.rsvp.defaultCustomText);
    setCustomText((prev) => (defaults.includes(prev) ? mr.defaultCustomText : prev));
  }, [demoState, locale, mr.defaultCustomText, phase]);

  const clearTimer = useCallback(() => {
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
      clearTimer();
      clock.stopMonitoring();
      sm.dispose();
    };
  }, [clearTimer, onPhaseChange]);

  const saveCompletedSession = useCallback(
    async (hasQuiz: boolean, correctAnswers: number, totalQuestions: number, trials: TrialRecord[]) => {
      const sm = smRef.current;
      const clock = clockRef.current;
      if (!sm || !clock) return;

      clock.stopMonitoring();
      if (clock.hadFrameDrop) sm.markFrameDrop();
      if (clock.hadVisibilityHidden) sm.markVisibilityHidden();

      const durationMs = sm.finish();
      const summary = finalizeRsvpSession({
        wpm: wpmRef.current,
        hasQuiz,
        correctAnswers,
        totalQuestions,
      });

      const record: SessionRecord = {
        sessionId: crypto.randomUUID(),
        moduleId: 'rsvp',
        variant: sourceMode === 'builtin' ? activePassage.id : 'custom_text',
        startedAt: startedAtRef.current,
        durationMs,
        inputProfile: trials.length > 0 ? computeInputProfile(trials) : 'mixed',
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        primaryMetricName: 'wpm',
        primaryMetricValue: summary.wpm,
        accuracy: summary.accuracy,
        meanReactionTimeMs: null,
        qualityFlags: sm.getQualityFlags(),
        metadata: {
          tokenCount: tokensRef.current.length,
          hasQuiz,
        },
        trials,
      };

      await db.sessions.add(record);
      setInQuiz(false);
      setLastSummary(record);
      setHistoryRefresh((c) => c + 1);
      onSessionSaved?.();
    },
    [activePassage.id, onSessionSaved, sourceMode],
  );

  const stepToken = useCallback(
    (idx: number) => {
      const sm = smRef.current;
      const clock = clockRef.current;
      if (!sm || !clock || sm.getPhase() !== 'RUNNING') return;

      if (idx >= tokensRef.current.length) {
        if (sourceMode === 'builtin') {
          setInQuiz(true);
        } else {
          void saveCompletedSession(false, 0, 0, []);
        }
        return;
      }

      tokenIdxRef.current = idx;
      const tok = tokensRef.current[idx]!;
      clock.scheduleFrame(() => {
        if (smRef.current?.getPhase() !== 'RUNNING') return;
        setTokenIdx(idx);
        const waitMs = computeTokenDurationMs(tok.text, wpmRef.current);
        timerRef.current = window.setTimeout(() => {
          stepToken(idx + 1);
        }, waitMs);
      });
    },
    [saveCompletedSession, sourceMode],
  );

  const handlePauseToggle = useCallback(() => {
    const sm = smRef.current;
    const clock = clockRef.current;
    if (!sm || !clock) return;

    if (sm.getPhase() === 'RUNNING') {
      clearTimer();
      clock.stopMonitoring();
      sm.pause();
    } else if (sm.getPhase() === 'PAUSED') {
      clock.startMonitoring();
      sm.resume();
      if (!inQuizRef.current) {
        stepToken(tokenIdxRef.current);
      }
    }
  }, [clearTimer, stepToken]);

  const stopDemo = useCallback(() => {
    demoSchedulerRef.current?.cancelAll();
    setDemoState('idle');
    setDemoCaption('');
    setDemoStepLabel('');
    setDemoTokens([]);
    setDemoTokenIdx(0);
    setDemoQuizStage('reading');
  }, []);

  const handleAbandon = useCallback(() => {
    stopDemo();
    clearTimer();
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    tokensRef.current = [];
    tokenIdxRef.current = 0;
    setTokens([]);
    setTokenIdx(0);
    setInQuiz(false);
    setQuizAnswers({});
    setLastSummary(null);
  }, [clearTimer, stopDemo]);

  const handleReturnHomeSafe = useCallback(() => {
    handleAbandon();
    onReturnHome();
  }, [handleAbandon, onReturnHome]);

  const startDemo = useCallback(() => {
    const scheduler = demoSchedulerRef.current;
    if (!scheduler) return;
    const rawText = sourceMode === 'builtin' ? activePassage.text : customText;
    const allTokens = tokenizeRsvpText(rawText);
    const slice = allTokens.slice(0, 16);
    if (slice.length === 0) return;

    clearTimer();
    clockRef.current?.stopMonitoring();
    smRef.current?.reset();
    setLastSummary(null);

    const token = scheduler.beginRun();
    const demoWpm = Math.min(Math.max(wpmRef.current, 220), 300);

    setDemoState('playing');
    setDemoTokens(slice);
    setDemoTokenIdx(0);
    setDemoQuizStage('reading');
    setDemoStepLabel(`1 / ${slice.length}`);
    setDemoCaption(mr.demoIntro(Math.round(demoWpm / DEMO_TIME_SCALE)));

    let elapsed = 0;
    slice.forEach((tok, idx) => {
      scheduler.schedule(token, elapsed, () => {
        setDemoTokenIdx(idx);
        setDemoStepLabel(`${idx + 1} / ${slice.length}`);
      });
      elapsed += computeTokenDurationMs(tok.text, demoWpm);
    });

    if (sourceMode === 'builtin' && activePassage.questions.length > 0) {
      scheduler.schedule(token, elapsed + 200, () => {
        setDemoQuizStage('quiz');
        setDemoStepLabel(mr.demoStepLabelQuiz);
        setDemoCaption(mr.demoQuizCaption);
      });
      scheduler.schedule(token, elapsed + 1100, () => {
        setDemoQuizStage('answered');
        setDemoState('done');
        setDemoCaption(mr.demoDoneBuiltin);
      });
    } else {
      scheduler.schedule(token, elapsed + 200, () => {
        setDemoState('done');
        setDemoCaption(mr.demoDoneCustom);
      });
    }
  }, [activePassage.questions.length, activePassage.text, clearTimer, customText, mr, sourceMode]);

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

    const textToRead = sourceMode === 'builtin' ? activePassage.text : customText;
    const parsed = tokenizeRsvpText(textToRead);
    if (parsed.length === 0) return;

    clearTimer();
    input.reset();
    input.recordControlInteraction(classifyPointerEvent(e));
    clock.resetQualityFlags();

    tokensRef.current = parsed;
    tokenIdxRef.current = 0;
    setTokens(parsed);
    setTokenIdx(0);
    setInQuiz(false);
    setQuizAnswers({});
    setLastSummary(null);
    startedAtRef.current = new Date().toISOString();

    clock.startMonitoring();
    sm.startRunning();
    stepToken(0);
  };

  const handleSubmitQuiz = async (e: React.PointerEvent<HTMLButtonElement>): Promise<void> => {
    const device = classifyPointerEvent(e);
    const questions = activePassage.questions;
    let correct = 0;
    const trials: TrialRecord[] = questions.map((q, idx) => {
      const chosen = quizAnswers[idx] ?? -1;
      const isCorrect = chosen === q.correctIndex;
      if (isCorrect) correct += 1;
      return {
        trialIndex: idx,
        isScored: true,
        condition: `quiz_q${idx + 1}`,
        stimulus: q.prompt,
        expectedResponse: String(q.correctIndex),
        actualResponse: chosen >= 0 ? String(chosen) : null,
        isCorrect,
        inputDevice: device,
        reactionTimeMs: null,
        timestampOffsetMs: smRef.current?.getDurationMs() ?? 0,
      };
    });

    await saveCompletedSession(true, correct, questions.length, trials);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCustomText(text);
  };

  const currentToken = tokens[tokenIdx];
  const currentDemoToken = demoTokens[demoTokenIdx];

  return (
    <section data-auto-demo-layout={demoState === 'playing' ? 'playing' : undefined} aria-label={mr.sectionAria} className="max-w-5xl mx-auto space-y-5">
      <SessionControlBar
        moduleTitle={mr.controlTitle}
        variantBadge={`${wpm} WPM`}
        phase={phase}
        onReturnHome={handleReturnHomeSafe}
        onPauseToggle={handlePauseToggle}
        onAbandon={handleAbandon}
        onStartDemo={startDemo}
        isDemo={demoState !== 'idle'}
        onStopDemo={stopDemo}
        statusItems={[
          {
            label: mr.statusProgress,
            value: inQuiz ? mr.statusQuiz : `${tokenIdx + 1} / ${tokens.length}`,
            tone: 'primary',
          },
          { label: mr.statusSpeed, value: `${wpm} WPM`, tone: 'neutral' },
        ]}
        rightSlot={
          <button
            type="button"
            onPointerDown={handleStart}
            className="btn-tactile min-h-12 px-5 rounded-xl bg-brand-primary text-white font-semibold text-sm hover:opacity-95"
          >
            {mr.startBtn}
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
          moduleTitle={mr.controlTitle}
          onResume={handlePauseToggle}
          onAbandon={handleAbandon}
          onReturnHome={handleReturnHomeSafe}
        />

        {(phase === 'IDLE' || phase === 'SUMMARY') && demoState === 'idle' && (
          <div className="space-y-4 bg-[#f7f9fc] p-4 rounded-2xl border border-[#c4c6cf]/60">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSourceMode('builtin')}
                  className={`btn-tactile min-h-12 px-4 rounded-xl text-sm font-semibold ${
                    sourceMode === 'builtin'
                      ? 'bg-brand-primary text-white'
                      : 'bg-white border border-[#c4c6cf] text-[#43474e]'
                  }`}
                >
                  {mr.sourceBuiltin}
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('custom')}
                  className={`btn-tactile min-h-12 px-4 rounded-xl text-sm font-semibold ${
                    sourceMode === 'custom'
                      ? 'bg-brand-primary text-white'
                      : 'bg-white border border-[#c4c6cf] text-[#43474e]'
                  }`}
                >
                  {mr.sourceCustom}
                </button>
              </div>

              <div className="flex items-center gap-3">
                <label htmlFor="rsvp-wpm" className="text-sm font-semibold text-[#191c1e] tabular-nums">
                  {mr.speedLabel(wpm)}
                </label>
                <input
                  id="rsvp-wpm"
                  type="range"
                  min={150}
                  max={1000}
                  step={25}
                  value={wpm}
                  onChange={(e) => setWpm(Number(e.target.value))}
                  className="w-40"
                />
              </div>
            </div>

            {sourceMode === 'builtin' ? (
              <select
                aria-label={mr.passageSelectAria}
                value={passageId}
                onChange={(e) => setPassageId(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-[#c4c6cf] bg-white text-sm font-semibold"
              >
                {ALL_BUILTIN_PASSAGES.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{mr.langTag[p.language]}] {p.title}
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-2">
                <textarea
                  rows={4}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#c4c6cf] bg-white text-sm"
                  placeholder={mr.customPlaceholder}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#43474e]">
                  <span>{mr.customNotice}</span>
                  <input
                    type="file"
                    accept=".txt,.md"
                    onChange={(e) => {
                      void handleFileUpload(e);
                    }}
                    className="text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {demoState !== 'idle' && demoQuizStage === 'reading' && currentDemoToken && (
          <div className="h-48 rounded-2xl border border-[#c4c6cf]/70 bg-[#f7f9fc] flex flex-col items-center justify-center px-4 select-none">
            <div className="w-full max-w-md text-center text-3xl sm:text-4xl font-bold font-mono text-[#191c1e]">
              {currentDemoToken.text}
            </div>
            <div className="mt-5 text-xs font-medium text-[#74777f] tabular-nums">
              {mr.demoProgress(demoTokenIdx + 1, demoTokens.length)}
            </div>
          </div>
        )}

        {demoState !== 'idle' && demoQuizStage !== 'reading' && activePassage.questions[0] && (
          <div className="space-y-3 bg-[#f7f9fc] p-5 rounded-2xl border border-[#c4c6cf]/60">
            <h2 className="text-base font-bold text-brand-primary">{mr.demoQuizTitle}</h2>
            <div className="bg-white p-4 rounded-xl border border-[#c4c6cf]/60 space-y-2.5">
              <p className="text-sm font-semibold text-[#191c1e]">
                1. {activePassage.questions[0].prompt}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activePassage.questions[0].options.map((opt, optIdx) => {
                  const isAnswer =
                    demoQuizStage === 'answered' &&
                    optIdx === activePassage.questions[0]!.correctIndex;
                  return (
                    <div
                      key={opt}
                      className={`min-h-12 px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm flex items-center justify-between ${
                        isAnswer
                          ? 'bg-[#c5ebdd] text-[#002019] border-[#43655a] font-bold'
                          : 'bg-[#f7f9fc] text-[#191c1e] border-[#c4c6cf]/70'
                      }`}
                    >
                      <span>{opt}</span>
                      {isAnswer && <span>{mr.demoCorrectBadge}</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {phase === 'RUNNING' && !inQuiz && currentToken && (
          <div className="h-48 rounded-2xl border border-[#c4c6cf]/70 bg-[#f7f9fc] flex flex-col items-center justify-center px-4 select-none">
            <div className="w-full max-w-md text-center text-3xl sm:text-4xl font-bold font-mono text-[#191c1e]">
              {currentToken.text}
            </div>
            <div className="mt-5 text-xs font-medium text-[#74777f] tabular-nums">
              {mr.runningHint(tokenIdx + 1, tokens.length, wpm)}
            </div>
          </div>
        )}

        {phase === 'RUNNING' && inQuiz && (
          <div className="space-y-4 bg-[#f7f9fc] p-5 rounded-2xl border border-[#c4c6cf]/60">
            <h2 className="text-base font-bold text-brand-primary">{mr.quizTitle}</h2>
            {activePassage.questions.map((q, qIdx) => (
              <div key={q.prompt} className="bg-white p-4 rounded-xl border border-[#c4c6cf]/60 space-y-2.5">
                <p className="text-sm font-semibold text-[#191c1e]">
                  {qIdx + 1}. {q.prompt}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                      className={`btn-tactile min-h-12 px-3.5 rounded-xl border text-left text-xs sm:text-sm ${
                        quizAnswers[qIdx] === optIdx
                          ? 'bg-brand-primary text-white border-brand-primary font-semibold'
                          : 'bg-[#f7f9fc] hover:bg-[#eceef1] text-[#191c1e] border-[#c4c6cf]/70'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button
              type="button"
              disabled={Object.keys(quizAnswers).length < 3}
              onPointerDown={(e) => {
                void handleSubmitQuiz(e);
              }}
              className="btn-tactile min-h-12 px-6 rounded-xl bg-brand-secondary text-white font-semibold text-sm disabled:opacity-40"
            >
              {mr.submitQuiz}
            </button>
          </div>
        )}

        {phase === 'SUMMARY' && lastSummary && (
          <SessionSummaryCard
            qualityFlags={lastSummary.qualityFlags}
            onRestart={handleStart}
            onReturnHome={handleReturnHomeSafe}
            metrics={[
              {
                label: mr.summarySpeed,
                value: `${lastSummary.primaryMetricValue} WPM`,
                accent: 'primary',
              },
              {
                label: mr.summaryAccuracy,
                value:
                  lastSummary.accuracy === null
                    ? t.common.naNoQuiz
                    : `${Math.round(lastSummary.accuracy * 100)}%`,
                accent: lastSummary.accuracy === null ? 'neutral' : 'success',
              },
              {
                label: mr.summaryTokens,
                value: String(lastSummary.metadata.tokenCount ?? 0),
              },
              {
                label: mr.summaryMode,
                value: lastSummary.metadata.hasQuiz ? mr.summaryModeQuiz : mr.summaryModeCustom,
              },
            ]}
          />
        )}
      </AutoDemoStage>

      <ModuleInfoAndHistory
        moduleId="rsvp"
        phase={phase}
        refreshTrigger={historyRefresh}
        onHistoryChanged={onSessionSaved}
      />
    </section>
  );
};
