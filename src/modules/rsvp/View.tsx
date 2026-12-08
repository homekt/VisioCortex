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
  type RsvpPassage,
} from './engine';

import { bankLabels, readingLabels } from './copy';
import { encodePassageBank, importPassageBank, PassageBankError, PASSAGE_BANK_FILE_LIMIT, readPassageBank } from './passageBank';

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
  const labels = readingLabels[locale];
  const bankCopy = bankLabels[locale];
  const [importedPassages, setImportedPassages] = useState<RsvpPassage[]>([]);
  const [importing, setImporting] = useState(false);
  const [bankNotice, setBankNotice] = useState<{ error: boolean; message: string } | null>(null);
  const [presentation, setPresentation] = useState<'paced' | 'full'>('paced');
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
  const readingDurationRef = useRef(0);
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
    () => importedPassages.find((p) => p.id === passageId) ??
      ALL_BUILTIN_PASSAGES.find((p) => p.id === passageId) ?? ALL_BUILTIN_PASSAGES[0]!,
    [importedPassages, passageId],
  );

  useEffect(() => {
    if (phase !== 'IDLE' || demoState !== 'idle') return;
    const matched = ALL_BUILTIN_PASSAGES.find((p) => p.language === locale);
    if (matched) {
      setPassageId((previous) => {
        const selected = [...importedPassages, ...ALL_BUILTIN_PASSAGES].find((passage) => passage.id === previous);
        return selected?.language === locale || importedPassages.some((passage) => passage.id === previous)
          ? previous : matched.id;
      });
    }
    const defaults = Object.values(MESSAGES_BY_LOCALE).map((m) => m.modules.rsvp.defaultCustomText);
    setCustomText((prev) => (defaults.includes(prev) ? mr.defaultCustomText : prev));
  }, [demoState, importedPassages, locale, mr.defaultCustomText, phase]);

  useEffect(() => {
    let active = true;
    void readPassageBank().then((passages) => {
      if (active) setImportedPassages(passages);
    }).catch(() => {
      if (active) setBankNotice({ error: true, message: bankCopy.readError });
    });
    return () => { active = false; };
  }, [bankCopy.readError]);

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
      if (!sm || !clock || sm.getPhase() !== 'RUNNING') return;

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
        primaryMetricName: summary.accuracy === null ? 'readingDurationMs' : 'comprehensionAccuracy',
        primaryMetricValue: summary.accuracy ?? readingDurationRef.current,
        accuracy: summary.accuracy,
        meanReactionTimeMs: null,
        qualityFlags: sm.getQualityFlags(),
        metadata: {
          tokenCount: tokensRef.current.length,
          hasQuiz,
          presentation,
          playbackWpm: presentation === 'paced' ? wpmRef.current : null,
          readingDurationMs: readingDurationRef.current,
          actualTokensPerMinute: readingDurationRef.current > 0
            ? (tokensRef.current.length * 60_000) / readingDurationRef.current
            : null,
        },
        trials,
      };

      await db.sessions.add(record);
      setInQuiz(false);
      setLastSummary(record);
      setHistoryRefresh((c) => c + 1);
      onSessionSaved?.();
    },
    [activePassage.id, onSessionSaved, presentation, sourceMode],
  );

  const finishReading = useCallback(() => {
    const sm = smRef.current;
    if (!sm || sm.getPhase() !== 'RUNNING' || inQuizRef.current) return;
    readingDurationRef.current = sm.getDurationMs();
    if (sourceMode === 'builtin') {
      inQuizRef.current = true;
      setInQuiz(true);
    } else void saveCompletedSession(false, 0, 0, []);
  }, [saveCompletedSession, sourceMode]);

  const stepToken = useCallback(
    (idx: number) => {
      const sm = smRef.current;
      const clock = clockRef.current;
      if (!sm || !clock || sm.getPhase() !== 'RUNNING') return;

      if (idx >= tokensRef.current.length) {
        finishReading();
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
    [finishReading],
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
      if (!inQuizRef.current && presentation === 'paced') {
        stepToken(tokenIdxRef.current);
      }
    }
  }, [clearTimer, presentation, stepToken]);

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
    const isFullText = presentation === 'full';
    setDemoStepLabel(isFullText ? labels.full : `1 / ${slice.length}`);
    setDemoCaption(isFullText ? labels.modeCompare : mr.demoIntro(Math.round(demoWpm / DEMO_TIME_SCALE)));

    let elapsed = isFullText ? 3500 : 0;
    if (!isFullText) slice.forEach((tok, idx) => {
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
  }, [activePassage.questions.length, activePassage.text, clearTimer, customText, labels, mr, presentation, sourceMode]);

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

  const handleStart = (): void => {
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
    if (presentation === 'paced') stepToken(0);
  };

  const handleSubmitQuiz = async (e: React.MouseEvent<HTMLButtonElement>): Promise<void> => {
    const device = e.detail === 0 ? 'keyboard' : classifyPointerEvent(e.nativeEvent as PointerEvent);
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

  const downloadBankTemplate = (): void => {
    const example = ALL_BUILTIN_PASSAGES.find((p) => p.language === locale) ?? ALL_BUILTIN_PASSAGES[0]!;
    const url = URL.createObjectURL(new Blob(
      [encodePassageBank([{ ...example, id: 'my-passage-01' }])],
      { type: 'application/json;charset=utf-8' },
    ));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'visiocortex-rsvp-template.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleBankUpload = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || importing) return;
    setImporting(true);
    setBankNotice(null);
    try {
      if (file.size > PASSAGE_BANK_FILE_LIMIT) throw new PassageBankError('limit');
      const result = await importPassageBank(await file.text());
      setImportedPassages(result.passages);
      setPassageId(result.added[0]?.id ?? result.firstId);
      setBankNotice({ error: false, message: bankCopy.done(result.added.length) });
    } catch (error) {
      const message = error instanceof PassageBankError
        ? error.kind === 'limit' ? bankCopy.limit
          : error.kind === 'duplicate' ? bankCopy.duplicate(error.field ?? '')
            : bankCopy.format(error.field ?? 'JSON')
        : bankCopy.storageError;
      setBankNotice({ error: true, message });
    } finally {
      setImporting(false);
    }
  };

  const currentToken = tokens[tokenIdx];
  const currentDemoToken = demoTokens[demoTokenIdx];

  return (
    <section data-auto-demo-layout={demoState === 'playing' ? 'playing' : undefined} aria-label={mr.sectionAria} className="max-w-5xl mx-auto space-y-5">
      <SessionControlBar
        moduleTitle={mr.controlTitle}
        variantBadge={presentation === 'paced' ? mr.speedLabel(wpm) : labels.full}
        phase={phase}
        onReturnHome={handleReturnHomeSafe}
        onPauseToggle={handlePauseToggle}
        onAbandon={handleAbandon}
        onStartDemo={importing ? undefined : startDemo}
        isDemo={demoState !== 'idle'}
        onStopDemo={stopDemo}
        statusItems={[
          {
            label: mr.statusProgress,
            value: inQuiz ? mr.statusQuiz : presentation === 'full' ? labels.full : `${tokenIdx + 1} / ${tokens.length}`,
            tone: 'primary',
          },
          ...(presentation === 'paced' ? [{ label: mr.summarySpeed, value: `${wpm} WPM`, tone: 'neutral' as const }] : []),
        ]}
        rightSlot={
          <button
            type="button"
            onClick={handleStart}
            disabled={importing}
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
                  {mr.sourceBuiltin} · {ALL_BUILTIN_PASSAGES.length + importedPassages.length}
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

              <label className="flex items-center gap-3 text-sm">
                {labels.mode}
                <select value={presentation} onChange={(event) => setPresentation(event.target.value as 'paced' | 'full')}
                  className="min-h-12 rounded-xl border border-[#c4c6cf] bg-white px-3">
                  <option value="paced">{labels.paced}</option>
                  <option value="full">{labels.full}</option>
                </select>
              </label>
              {presentation === 'paced' && <div className="flex flex-wrap items-center gap-3">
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
                  className="w-40 max-w-full"
                />
              </div>}
            </div>
            <p className="text-xs text-[#43474e]">{labels.modeCompare}</p>

            {sourceMode === 'builtin' ? (
              <div className="space-y-3">
                <select
                  aria-label={mr.passageSelectAria}
                  value={passageId}
                  onChange={(e) => setPassageId(e.target.value)}
                  className="w-full min-w-0 min-h-12 px-3 rounded-xl border border-[#c4c6cf] bg-white text-sm font-semibold"
                >
                  <optgroup label={`${bankCopy.builtIn} (${ALL_BUILTIN_PASSAGES.length})`}>
                    {ALL_BUILTIN_PASSAGES.map((p) => (
                      <option key={p.id} value={p.id}>[{mr.langTag[p.language]}] {p.title}</option>
                    ))}
                  </optgroup>
                  {importedPassages.length > 0 && (
                    <optgroup label={`${bankCopy.imported} (${importedPassages.length})`}>
                      {importedPassages.map((p) => (
                        <option key={p.id} value={p.id}>[{mr.langTag[p.language]}] {p.title}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <details className="rounded-xl border border-[#c4c6cf] bg-white p-3">
                  <summary className="cursor-pointer text-sm font-semibold text-brand-primary">{bankCopy.tools}</summary>
                  <p className="my-3 text-sm text-[#43474e]">{bankCopy.instructions}</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" onClick={downloadBankTemplate}
                      className="btn-tactile min-h-12 rounded-xl border border-[#c4c6cf] px-3 text-sm font-semibold text-brand-primary">
                      {bankCopy.sample}
                    </button>
                    <label className="flex min-w-0 flex-col gap-1 text-sm text-[#43474e]">
                      {bankCopy.upload}
                      <input type="file" accept=".json,application/json" disabled={importing}
                        onChange={(event) => void handleBankUpload(event)} className="w-full min-w-0 text-xs" />
                    </label>
                  </div>
                </details>
                {bankNotice && (
                  <p role={bankNotice.error ? 'alert' : 'status'} className="text-sm text-[#43474e]">{bankNotice.message}</p>
                )}
              </div>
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

        {demoState !== 'idle' && demoQuizStage === 'reading' && presentation === 'paced' && currentDemoToken && (
          <div className="h-48 rounded-2xl border border-[#c4c6cf]/70 bg-[#f7f9fc] flex flex-col items-center justify-center px-4 select-none">
            <div className="w-full max-w-md text-center text-3xl sm:text-4xl font-bold font-mono text-[#191c1e]">
              {currentDemoToken.text}
            </div>
            <div className="mt-5 text-xs font-medium text-[#74777f] tabular-nums">
              {mr.demoProgress(demoTokenIdx + 1, demoTokens.length)}
            </div>
          </div>
        )}

        {demoState !== 'idle' && demoQuizStage === 'reading' && presentation === 'full' && (
          <div className="space-y-4 rounded-2xl border border-[#c4c6cf]/70 bg-[#f7f9fc] p-5">
            <p className="max-w-prose whitespace-pre-wrap break-words text-base leading-loose">
              {sourceMode === 'builtin' ? activePassage.text : customText.slice(0, 500)}
            </p>
            <button type="button" disabled className="min-h-12 rounded-xl bg-brand-primary px-5 text-white">
              {labels.finish}
            </button>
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

        {phase === 'RUNNING' && !inQuiz && presentation === 'full' && (
          <div className="space-y-4 rounded-2xl border border-[#c4c6cf]/70 bg-[#f7f9fc] p-5">
            <p className="max-w-prose whitespace-pre-wrap break-words text-base leading-loose">
              {sourceMode === 'builtin' ? activePassage.text : customText}
            </p>
            <button type="button" onClick={finishReading}
              className="btn-tactile min-h-12 rounded-xl bg-brand-primary px-5 font-semibold text-white">
              {labels.finish}
            </button>
          </div>
        )}

        {phase === 'RUNNING' && !inQuiz && presentation === 'paced' && currentToken && (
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
              <fieldset key={q.prompt} className="bg-white p-4 rounded-xl border border-[#c4c6cf]/60 space-y-2.5">
                <legend className="px-1 text-sm font-semibold text-[#191c1e]">
                  {qIdx + 1}. {q.prompt}
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => (
                    <button
                      key={opt}
                      type="button"
                      aria-pressed={quizAnswers[qIdx] === optIdx}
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
              </fieldset>
            ))}
            <button
              type="button"
              disabled={Object.keys(quizAnswers).length < activePassage.questions.length}
              onClick={(e) => {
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
            onKeyboardRestart={handleStart}
            onReturnHome={handleReturnHomeSafe}
            metrics={[
              {
                label: mr.summaryAccuracy,
                value:
                  lastSummary.accuracy === null
                    ? t.common.naNoQuiz
                    : `${Math.round(lastSummary.accuracy * 100)}%`,
                accent: lastSummary.accuracy === null ? 'neutral' : 'primary',
              },
              ...(typeof lastSummary.metadata.playbackWpm === 'number' ? [{
                label: mr.summarySpeed,
                value: `${lastSummary.metadata.playbackWpm} WPM`,
              }] : []),
              {
                label: labels.rate,
                value: typeof lastSummary.metadata.actualTokensPerMinute === 'number'
                  ? String(Math.round(lastSummary.metadata.actualTokensPerMinute)) : '—',
              },
              {
                label: labels.duration,
                value: `${(Number(lastSummary.metadata.readingDurationMs) / 1000).toFixed(1)} s`,
              },
              {
                label: labels.mode,
                value: lastSummary.metadata.presentation === 'full' ? labels.full : labels.paced,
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
