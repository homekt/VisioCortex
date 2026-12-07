import { useCallback, useEffect, useRef, useState } from 'react';
import { classifyPointerEvent, computeInputProfile } from '../../core/input';
import { SessionStateMachine } from '../../core/stateMachine';
import type { InputDevice, SessionPhase, SessionRecord, TrialRecord } from '../../core/types';
import { useI18n } from '../../i18n/context';
import { db } from '../../storage/db';
import { AutoDemoBanner, AutoDemoStage } from '../../ui/AutoDemoBanner';
import { ModuleInfoAndHistory } from '../../ui/ModuleInfoAndHistory';
import { PauseOverlay } from '../../ui/PauseOverlay';
import { SessionControlBar } from '../../ui/SessionControlBar';
import { SessionSummaryCard } from '../../ui/SessionSummaryCard';
import { practiceCopy, practiceLabels } from './copy';
import { makeTrials, scoreTrials, type PracticeId, type PracticeTrial } from './engine';

interface Props {
  readonly id: PracticeId;
  readonly onPhaseChange: (phase: SessionPhase) => void;
  readonly onSessionSaved: () => void;
  readonly onReturnHome: () => void;
}

const optionStyle = 'btn-tactile min-h-12 rounded-xl border border-[#c4c6cf] bg-white px-5 py-2 text-sm font-semibold text-[#191c1e]';
const palette = [
  ['#2563a8', '●'], ['#bd442a', '◆'], ['#286447', '▲'], ['#704292', '■'],
  ['#825b08', '✦'], ['#146b76', '✚'], ['#a62d7a', '⬟'],
];

export default function CognitivePractice({ id, onPhaseChange, onSessionSaved, onReturnHome }: Props) {
  const { locale, t } = useI18n();
  const copy = practiceCopy[locale];
  const [title, description] = practiceLabels[locale][id];
  const [machine] = useState(() => new SessionStateMachine());
  const [phase, setPhase] = useState<SessionPhase>('IDLE');
  const [trials, setTrials] = useState<PracticeTrial[]>([]);
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<'cue' | 'gap' | 'answer' | 'feedback'>('cue');
  const [feedback, setFeedback] = useState(false);
  const [summary, setSummary] = useState<SessionRecord | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const [demo, setDemo] = useState<'idle' | 'cue' | 'answer' | 'done'>('idle');
  const startedAt = useRef('');
  const activeResponseAt = useRef<number | null>(null);
  const records = useRef<TrialRecord[]>([]);
  const trial = trials[index];
  const change = id === 'change-detection';
  const goNoGo = id === 'go-no-go';
  const playingDemo = demo === 'cue' || demo === 'answer';

  useEffect(() => {
    const unsubscribe = machine.subscribe((next) => { setPhase(next); onPhaseChange(next); });
    return () => { unsubscribe(); machine.dispose(); };
  }, [machine, onPhaseChange]);

  const start = () => {
    setDemo('idle');
    setSummary(null);
    setSaveError(false);
    records.current = [];
    activeResponseAt.current = null;
    startedAt.current = new Date().toISOString();
    setTrials(makeTrials(id));
    setIndex(0);
    setStage('cue');
    machine.startRunning();
  };

  const respond = useCallback((answer: string | null, device: InputDevice | null) => {
    const responseAt = activeResponseAt.current;
    if (!trial || responseAt === null || machine.getPhase() !== 'RUNNING') return;
    activeResponseAt.current = null;
    const isCorrect = answer === trial.expected;
    records.current.push({
      trialIndex: index,
      isScored: !trial.warmup,
      condition: trial.condition,
      stimulus: JSON.stringify({ first: trial.first, second: trial.second, digit: trial.digit, rule: trial.rule }),
      expectedResponse: trial.expected ?? 'withhold',
      actualResponse: answer,
      isCorrect,
      inputDevice: device,
      reactionTimeMs: answer === null ? null : performance.now() - responseAt,
      timestampOffsetMs: machine.getDurationMs(),
    });
    setFeedback(isCorrect);
    setStage('feedback');
  }, [index, machine, trial]);

  useEffect(() => {
    if (phase !== 'RUNNING' || !trial) return;
    let timer: number;
    let frame = 0;
    if (stage === 'cue') {
      timer = window.setTimeout(() => setStage(change ? 'gap' : 'answer'), change ? 800 : goNoGo ? 500 : 450);
    } else if (stage === 'gap') {
      timer = window.setTimeout(() => setStage('answer'), 600);
    } else if (stage === 'answer') {
      frame = window.requestAnimationFrame(() => {
        activeResponseAt.current = performance.now();
        timer = window.setTimeout(() => respond(null, null), goNoGo ? 850 : 3000);
      });
    } else {
      timer = window.setTimeout(() => {
        if (index + 1 < trials.length) {
          setIndex(index + 1);
          setStage('cue');
          return;
        }
        const scored = scoreTrials(records.current);
        const record: SessionRecord = {
          sessionId: crypto.randomUUID(),
          moduleId: id,
          variant: 'practice_v1',
          startedAt: startedAt.current,
          durationMs: machine.finish(),
          inputProfile: computeInputProfile(records.current),
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          primaryMetricName: 'accuracy',
          primaryMetricValue: scored.accuracy,
          accuracy: scored.accuracy,
          meanReactionTimeMs: scored.meanReactionTimeMs,
          qualityFlags: machine.getQualityFlags(),
          metadata: { ...scored },
          trials: [...records.current],
        };
        setSummary(record);
        void db.sessions.add(record).then(() => {
          setHistoryRefresh((value) => value + 1);
          onSessionSaved();
        }).catch(() => setSaveError(true));
      }, 550);
    }
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      activeResponseAt.current = null;
    };
  }, [change, goNoGo, id, index, machine, onSessionSaved, phase, respond, stage, trial, trials.length]);

  useEffect(() => {
    if (demo !== 'cue' && demo !== 'answer') return;
    const timer = window.setTimeout(() => setDemo(demo === 'cue' ? 'answer' : 'done'), 2000);
    return () => window.clearTimeout(timer);
  }, [demo]);

  const togglePause = useCallback(() => {
    if (machine.getPhase() === 'RUNNING') {
      activeResponseAt.current = null;
      if (stage !== 'feedback') setStage('cue');
      machine.pause();
    } else if (machine.getPhase() === 'PAUSED') {
      machine.resume();
    }
  }, [machine, stage]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'Escape') {
        if (demo !== 'idle') setDemo('idle');
        else togglePause();
        return;
      }
      if (activeResponseAt.current === null) return;
      if (goNoGo && event.code === 'Space') {
        event.preventDefault();
        respond('go', 'keyboard');
      } else if (!goNoGo && (event.code === 'ArrowLeft' || event.code === 'ArrowRight')) {
        event.preventDefault();
        const left = event.code === 'ArrowLeft';
        respond(change ? (left ? 'same' : 'changed') : (left ? 'left' : 'right'), 'keyboard');
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [change, demo, goNoGo, respond, togglePause]);

  const abandon = () => {
    setDemo('idle');
    activeResponseAt.current = null;
    machine.reset();
  };
  const home = () => { abandon(); onReturnHome(); };
  const demoTrial: PracticeTrial = {
    expected: change ? 'changed' : goNoGo ? null : 'right',
    condition: '',
    first: [0, 1, 2, 3],
    second: [0, 1, 4, 3],
    rule: demo === 'cue' ? 'parity' : 'magnitude',
    digit: 8,
  };
  const screenTrial = playingDemo ? demoTrial : trial;
  const screenStage = playingDemo ? demo : stage;
  const button = (label: string, answer: string) => (
    <button type="button" className={optionStyle} disabled={playingDemo}
      onClick={(event) => respond(answer, event.detail === 0 ? 'keyboard' :
        classifyPointerEvent(event.nativeEvent as PointerEvent))}>
      {label}
    </button>
  );

  return (
    <section aria-label={title} data-auto-demo-layout={playingDemo ? 'playing' : undefined}
      className="mx-auto max-w-5xl space-y-5">
      <SessionControlBar moduleTitle={title} phase={phase} onReturnHome={home} onAbandon={abandon}
        onPauseToggle={togglePause} onStartDemo={() => setDemo('cue')}
        isDemo={demo !== 'idle'} onStopDemo={() => setDemo('idle')} />
      <AutoDemoBanner visible={demo !== 'idle'} isFinished={demo === 'done'}
        caption={demo === 'done' ? copy.demoDone : demo === 'cue' && change ? copy.memorize : description}
        onReplay={() => setDemo('cue')} onStop={() => setDemo('idle')} />
      <AutoDemoStage playing={playingDemo} className="space-y-4 rounded-2xl border border-[#c4c6cf] bg-white p-5 sm:p-8">
        <PauseOverlay visible={phase === 'PAUSED'} moduleTitle={title} onResume={togglePause} onAbandon={abandon} onReturnHome={home} />
        {phase === 'IDLE' && demo === 'idle' && (
          <>
            <p>{description}</p><p className="text-sm">{copy.keys}</p>
            <button type="button" className={optionStyle} onClick={start}>{t.common.startTraining}</button>
          </>
        )}
        {(phase === 'RUNNING' || playingDemo) && screenTrial && (
          <div className={`grid min-h-60 gap-4 text-center ${change ? 'grid-cols-[minmax(0,1fr)] content-center' : 'place-content-center'}`}>
            {!playingDemo && <p className="text-sm tabular-nums">{copy.progress} {index + 1} / {trials.length}</p>}
            {screenStage === 'feedback' && <p role="status">{feedback ? copy.correct : copy.incorrect}</p>}
            {screenStage === 'gap' && <p aria-hidden="true">+</p>}
            {change && (screenStage === 'cue' || screenStage === 'answer') && (
              <>
                <p>{screenStage === 'cue' ? copy.memorize : copy.decide}</p>
                <div data-testid="change-detection-board" className="grid w-[min(12.5rem,100%)] grid-cols-2 gap-2 justify-self-center" aria-hidden="true">
                  {(screenStage === 'cue' ? screenTrial.first : screenTrial.second)?.map((value, cell) => (
                    <span key={cell} style={{ backgroundColor: palette[value]![0] }}
                      className="grid aspect-square place-items-center rounded-lg text-4xl text-white">{palette[value]![1]}</span>
                  ))}
                </div>
              </>
            )}
            {goNoGo && screenStage === 'cue' && <p aria-hidden="true">+</p>}
            {goNoGo && screenStage === 'answer' && (
              <p className="text-3xl font-bold">{screenTrial.expected === 'go' ? copy.go : copy.stop}</p>
            )}
            {!change && !goNoGo && (screenStage === 'cue' || screenStage === 'answer') && (
              <div><p>{screenTrial.rule === 'parity' ? copy.parity : copy.magnitude}</p>
                {screenStage === 'answer' && <p className="text-3xl font-bold">{screenTrial.digit}</p>}</div>
            )}
            {screenStage === 'answer' && (
              <div className="flex flex-wrap justify-center gap-3">
                {change ? <>{button(copy.same, 'same')}{button(copy.changed, 'changed')}</> :
                  goNoGo ? button(copy.go, 'go') : screenTrial.rule === 'parity' ?
                    <>{button(copy.odd, 'left')}{button(copy.even, 'right')}</> :
                    <>{button(copy.low, 'left')}{button(copy.high, 'right')}</>}
              </div>
            )}
          </div>
        )}
        {phase === 'SUMMARY' && summary && demo === 'idle' && (
          <SessionSummaryCard qualityFlags={summary.qualityFlags} onRestart={start} onKeyboardRestart={start} onReturnHome={home}
            metrics={[
              { label: copy.accuracy, value: `${Math.round(summary.primaryMetricValue * 100)}%`, accent: 'primary' },
              ...(id === 'task-switch' ? [{
                label: copy.switchCost,
                value: typeof summary.metadata.switchCostMs === 'number' ? `${Math.round(summary.metadata.switchCostMs)} ms` : copy.unavailable,
              }] : [
                { label: copy.hits, value: String(summary.metadata.hits) },
                { label: copy.falseAlarms, value: String(summary.metadata.falseAlarms) },
                ...(goNoGo ? [{ label: copy.omissions, value: String(summary.metadata.omissions) }] : []),
              ]),
            ]} />
        )}
        {saveError && <p role="alert">{copy.error}</p>}
      </AutoDemoStage>
      <ModuleInfoAndHistory moduleId={id} phase={phase} refreshTrigger={historyRefresh} onHistoryChanged={onSessionSaved} />
    </section>
  );
}
