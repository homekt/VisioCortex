/**
 * 程式名稱：App.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:23
 * 程式用途：組合主框架、延遲載入九大認知訓練模組並傳遞返回主畫面導覽控制
 */

import React, { Suspense, lazy, useCallback, useRef, useState } from 'react';
import type { ModuleId, SessionPhase } from './core/types';
import { I18nProvider, useI18n } from './i18n/context';
import { isPracticeId } from './modules/cognitive-practice/engine';
import { Dashboard } from './ui/Dashboard';
import { Layout, type ActiveRoute } from './ui/Layout';

const SchulteView = lazy(() =>
  import('./modules/schulte/View').then((m) => ({ default: m.SchulteView })),
);
const MotView = lazy(() =>
  import('./modules/mot/View').then((m) => ({ default: m.MotView })),
);
const TmtView = lazy(() =>
  import('./modules/tmt/View').then((m) => ({ default: m.TmtView })),
);
const StroopView = lazy(() =>
  import('./modules/stroop/View').then((m) => ({ default: m.StroopView })),
);
const FlankerView = lazy(() =>
  import('./modules/flanker/View').then((m) => ({ default: m.FlankerView })),
);
const SdmtView = lazy(() =>
  import('./modules/sdmt/View').then((m) => ({ default: m.SdmtView })),
);
const DualNBackView = lazy(() =>
  import('./modules/dual-n-back/View').then((m) => ({ default: m.DualNBackView })),
);
const CorsiView = lazy(() =>
  import('./modules/corsi/View').then((m) => ({ default: m.CorsiView })),
);
const RsvpView = lazy(() =>
  import('./modules/rsvp/View').then((m) => ({ default: m.RsvpView })),
);

const CognitivePractice = lazy(() => import('./modules/cognitive-practice/View'));
const AttentionResetW1 = lazy(() =>
  import('./modules/attention-reset-w1/W1Prototype').then((m) => ({ default: m.W1Prototype })),
);

const AppShell: React.FC = () => {
  const { t } = useI18n();
  const [route, setRoute] = useState<ActiveRoute>('dashboard');
  const [sessionPhase, setSessionPhase] = useState<SessionPhase>('IDLE');
  const [refreshSignal, setRefreshSignal] = useState(0);

  const dashboardReturn = useRef<{ id: string; scrollY: number } | null>(null);
  const [trendModule, setTrendModule] = useState<ModuleId>('schulte');
  const [historyFilter, setHistoryFilter] = useState<'all' | ModuleId>('all');

  const handleSelectRoute = useCallback((next: ActiveRoute) => {
    if (route === 'dashboard' && next !== 'dashboard') {
      dashboardReturn.current = { id: 'dashboard-title', scrollY: 0 };
    }
    setSessionPhase('IDLE');
    setRoute(next);
  }, [route]);

  const launchFromDashboard = useCallback((next: ModuleId, triggerId: string) => {
    dashboardReturn.current = { id: triggerId, scrollY: window.scrollY };
    setSessionPhase('IDLE');
    setRoute(next);
  }, []);

  const restoreDashboard = useCallback(() => {
    const target = dashboardReturn.current;
    if (!target) return;
    const trigger = document.getElementById(target.id);
    (trigger ?? document.getElementById('dashboard-title'))?.focus({ preventScroll: true });
    if (trigger) window.scrollTo(0, target.scrollY);
    else window.scrollTo(0, 0);
    dashboardReturn.current = null;
  }, []);

  const handleReturnHome = useCallback(() => {
    setSessionPhase('IDLE');
    setRoute('dashboard');
  }, []);

  const handleSessionSaved = useCallback(() => {
    setRefreshSignal((c) => c + 1);
  }, []);

  return (
    <Layout activeRoute={route} onSelectRoute={handleSelectRoute} sessionPhase={sessionPhase}>
      <Suspense
        fallback={
          <div role="status" className="p-10 text-center text-sm text-[#43474e]">{t.common.loadingModule}</div>
        }
      >
        {isPracticeId(route) && (
          <CognitivePractice key={route} id={route} onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved} onReturnHome={handleReturnHome} />
        )}
        {route === 'dashboard' && (
          <Dashboard
            refreshSignal={refreshSignal}
            onLaunchModule={launchFromDashboard}
            restoreFocus={restoreDashboard}
            selectedModule={trendModule}
            onSelectModule={setTrendModule}
            historyFilter={historyFilter}
            onFilterHistory={setHistoryFilter}
          />
        )}
        {route === 'schulte' && (
          <SchulteView
            onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved}
            onReturnHome={handleReturnHome}
          />
        )}
        {route === 'mot' && (
          <MotView
            onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved}
            onReturnHome={handleReturnHome}
          />
        )}
        {route === 'tmt' && (
          <TmtView
            onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved}
            onReturnHome={handleReturnHome}
          />
        )}
        {route === 'stroop' && (
          <StroopView
            onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved}
            onReturnHome={handleReturnHome}
          />
        )}
        {route === 'flanker' && (
          <FlankerView
            onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved}
            onReturnHome={handleReturnHome}
          />
        )}
        {route === 'sdmt' && (
          <SdmtView
            onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved}
            onReturnHome={handleReturnHome}
          />
        )}
        {route === 'dual-n-back' && (
          <DualNBackView
            onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved}
            onReturnHome={handleReturnHome}
          />
        )}
        {route === 'corsi' && (
          <CorsiView
            onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved}
            onReturnHome={handleReturnHome}
          />
        )}
        {route === 'rsvp' && (
          <RsvpView
            onPhaseChange={setSessionPhase}
            onSessionSaved={handleSessionSaved}
            onReturnHome={handleReturnHome}
          />
        )}
        {route === 'attention-reset' && (
          <AttentionResetW1
            embedded
            onReturnHome={handleReturnHome}
          />
        )}
      </Suspense>
    </Layout>
  );
};

export const App: React.FC = () => (
  <I18nProvider>
    <AppShell />
  </I18nProvider>
);
