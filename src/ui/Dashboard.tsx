/**
 * 程式名稱：Dashboard.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:48
 * 程式用途：依 Stitch 非對稱 Bento 設計實作個人認知儀表板、模組 PB 統計、篩選刪除與本機備份管理
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ModuleId, SessionInputProfile, SessionRecord } from '../core/types';
import {
  computePersonalBest,
  formatSessionDateTime,
  formatSessionMetric,
} from '../data/moduleGuides';
import { useI18n } from '../i18n/context';
import { isPracticeId } from '../modules/cognitive-practice/engine';
import { computeTmtSwitchingCost } from '../modules/tmt/engine';
import { exportBackupJson, exportSessionsCsv, importBackupJson } from '../storage/backup';
import { db } from '../storage/db';
import { MODULE_NAV_ITEMS } from './Layout';
import { TrainingModuleIcon } from './TrainingModuleIcon';

export interface DashboardProps {
  readonly refreshSignal: number;
  readonly onLaunchModule: (moduleId: ModuleId, triggerId: string) => void;
  readonly restoreFocus: () => void;
  readonly selectedModule: ModuleId;
  readonly onSelectModule: (moduleId: ModuleId) => void;
  readonly historyFilter: 'all' | ModuleId;
  readonly onFilterHistory: (filter: 'all' | ModuleId) => void;
}

const CHART_W = 680;
const CHART_H = 260;
const PAD_L = 56;
const PAD_R = 24;
const PAD_T = 24;
const PAD_B = 36;

const TRACK_STYLES: Record<
  Exclude<SessionInputProfile, 'mixed'>,
  { stroke: string; dash?: string }
> = {
  keyboard: { stroke: '#022448' },
  touch: { stroke: '#43655a', dash: '8 5' },
  mouse: { stroke: '#64748B', dash: '2 4' },
};

export const Dashboard: React.FC<DashboardProps> = ({
  refreshSignal, onLaunchModule, restoreFocus, selectedModule, onSelectModule,
  historyFilter, onFilterHistory,
}) => {
  const { locale, t } = useI18n();
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const loadRequest = useRef(0);
  const latestSession = sessions[sessions.length - 1];
  const loadFeedback = useRef<HTMLDivElement>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const historyFilterRef = useRef<HTMLSelectElement>(null);

  const loadSessions = useCallback(async () => {
    const request = ++loadRequest.current;
    setLoadState('loading');
    try {
      const rows = await db.sessions.orderBy('startedAt').toArray();
      if (request === loadRequest.current) {
        setSessions(rows);
        setLoadState('ready');
      }
    } catch {
      if (request === loadRequest.current) setLoadState('error');
    }
  }, []);

  useEffect(() => {
    void loadSessions();
    return () => { loadRequest.current++; };
  }, [loadSessions, refreshSignal]);

  useLayoutEffect(() => {
    if (loadState !== 'loading') restoreFocus();
  }, [loadState, restoreFocus]);

  const percentageChart = selectedModule === 'rsvp' || isPracticeId(selectedModule);
  const moduleSessions = useMemo(
    () =>
      sessions.flatMap((session) => {
        if (session.moduleId !== selectedModule) return [];
        if (selectedModule === 'rsvp') {
          return session.accuracy === null ? [] : [{ ...session, primaryMetricValue: session.accuracy }];
        }
        return Number.isFinite(session.primaryMetricValue) ? [session] : [];
      }),
    [selectedModule, sessions],
  );

  const filteredHistory = useMemo(() => {
    const list =
      historyFilter === 'all'
        ? sessions
        : sessions.filter((s) => s.moduleId === historyFilter);
    return list.slice().reverse().slice(0, 20);
  }, [historyFilter, sessions]);

  const switchingCost = useMemo(() => computeTmtSwitchingCost(sessions), [sessions]);

  const chartData = useMemo(() => {
    if (moduleSessions.length === 0) return null;
    const scale = percentageChart ? 100 : 1;
    const values = moduleSessions.map((s) => s.primaryMetricValue * scale);
    let minV = percentageChart ? 0 : Math.min(...values);
    let maxV = percentageChart ? 100 : Math.max(...values);
    if (minV === maxV) {
      minV = minV - 10;
      maxV = maxV + 10;
    }
    const plotW = CHART_W - PAD_L - PAD_R;
    const plotH = CHART_H - PAD_T - PAD_B;
    const count = moduleSessions.length;

    const mapPoint = (idx: number, val: number): { x: number; y: number } => {
      const x = count === 1 ? PAD_L + plotW / 2 : PAD_L + (idx / (count - 1)) * plotW;
      const y = PAD_T + (1 - (val - minV) / (maxV - minV)) * plotH;
      return { x, y };
    };

    const byTrack: Record<SessionInputProfile, { x: number; y: number; s: SessionRecord }[]> = {
      keyboard: [],
      touch: [],
      mouse: [],
      mixed: [],
    };

    moduleSessions.forEach((s, idx) => {
      const pt = mapPoint(idx, s.primaryMetricValue * scale);
      byTrack[s.inputProfile].push({ ...pt, s });
    });

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      y: PAD_T + (1 - ratio) * plotH,
      val: minV + ratio * (maxV - minV),
    }));

    return { minV, maxV, byTrack, ticks };
  }, [moduleSessions, percentageChart]);

  const triggerDownload = (content: string, filename: string, mime: string): void => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = async (): Promise<void> => {
    const json = await exportBackupJson(db);
    triggerDownload(json, `cognitive-trainer-backup-${Date.now()}.json`, 'application/json');
    setBackupMessage({ type: 'ok', text: t.dashboard.exportJsonOk });
  };

  const handleExportCsv = (): void => {
    const csv = exportSessionsCsv(sessions);
    triggerDownload(csv, `cognitive-trainer-report-${Date.now()}.csv`, 'text/csv;charset=utf-8');
    setBackupMessage({ type: 'ok', text: t.dashboard.exportCsvOk });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const res = await importBackupJson(raw, db);
      await loadSessions();
      setBackupMessage({
        type: 'ok',
        text: t.dashboard.importOk(res.importedSessions, res.skippedDuplicates),
      });
    } catch (err) {
      setBackupMessage({
        type: 'err',
        text: err instanceof Error ? err.message : t.dashboard.importErrFallback,
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteSession = async (id: number | undefined): Promise<void> => {
    if (id === undefined) return;
    await db.sessions.delete(id);
    await loadSessions();
  };

  return (
    <div className="space-y-6">
      {/* Top Heading + Backup Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 id="dashboard-title" tabIndex={-1} className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-primary">
            {t.dashboard.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#43474e]">
            {t.dashboard.subtitle}
          </p>
        </div>


      </div>
      <section aria-labelledby="training-entry-title" className="rounded-2xl border border-[#c4c6cf]/60 bg-white p-4 sm:p-6 space-y-4">
        <h2 id="training-entry-title" className="text-lg font-bold text-brand-primary">
          {t.common.startTraining}
        </h2>
        <p className="text-sm text-[#43474e]">
          {loadState === 'ready' && sessions.length === 0 ? t.pilot.firstRun : t.dashboard.studioSubtitle}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            id="launch-schulte-primary"
            type="button"
            className="btn-tactile min-h-12 rounded-xl bg-brand-primary px-5 text-sm font-bold text-white"
            onClick={(e) => onLaunchModule('schulte', e.currentTarget.id)}
          >
            {t.pilot.startSchulte}
          </button>
          <a href="#training-modules" className="inline-flex min-h-12 items-center rounded-xl px-3 text-sm font-semibold text-brand-primary underline">
            {t.pilot.chooseModule}
          </a>
          {loadState === 'ready' && sessions.length > 0 && (
            <a href="#training-progress" onClick={() => { if (latestSession) onSelectModule(latestSession.moduleId); }} className="inline-flex min-h-12 items-center rounded-xl px-3 text-sm font-semibold text-brand-primary underline">
              {t.pilot.reviewProgress}
            </a>
          )}
        </div>
        {loadState === 'ready' && latestSession && (
          <div data-testid="latest-session" className="flex flex-wrap items-center gap-3 border-t border-[#c4c6cf]/60 pt-3 text-sm text-[#43474e]">
            <div>
              <span className="font-semibold">{t.pilot.latestSession}</span>
              {' · '}{t.nav.modules[latestSession.moduleId].label}
              {' · '}{formatSessionMetric(latestSession, locale)}
            </div>
            <button
              id={`launch-recent-${latestSession.moduleId}`}
              type="button"
              className="btn-tactile min-h-12 rounded-xl px-3 font-semibold text-brand-primary underline"
              onClick={(e) => onLaunchModule(latestSession.moduleId, e.currentTarget.id)}
            >
              {t.pilot.reopen}
            </button>
          </div>
        )}
      </section>

      <div ref={loadFeedback} tabIndex={-1}>
        {loadState === 'loading' && <p role="status" className="text-sm text-[#43474e]">{t.pilot.loading}</p>}
        {loadState === 'error' && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-sm font-semibold text-[#ba1a1a]">{t.pilot.loadError}</p>
            <button type="button" className="btn-tactile min-h-12 px-4 rounded-xl bg-white text-brand-primary font-semibold"
              onClick={() => { loadFeedback.current?.focus(); void loadSessions(); }}>
              {t.pilot.retry}
            </button>
          </div>
        )}
      </div>

      {/* Training module catalog */}
      <section id="training-modules" tabIndex={-1} aria-labelledby="training-modules-title" className="training-catalog space-y-4 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="training-modules-title" className="text-lg font-bold text-brand-primary">{t.dashboard.studioTitle}</h2>
          <span className="text-xs font-medium text-[#74777f]">{t.dashboard.studioSubtitle}</span>
        </div>

        {(['spatial', 'speed', 'memory', 'metacognition'] as const).map((cat) => {
          const domainTitle = t.nav.categories[cat];
          const items = MODULE_NAV_ITEMS.filter((m) => m.category === cat);
          return (
            <div key={cat} className="space-y-2.5">
              <h3 className="text-sm font-semibold text-[#43474e]">{domainTitle}</h3>
              <div className="training-module-grid" data-training-category={cat}>
                {items.map((item) => {
                  const modSessions = sessions.filter((s) => s.moduleId === item.id);
                  const pb = computePersonalBest(item.id, modSessions);
                  const localized = t.nav.modules[item.id];
                  return (
                    <article
                      key={item.id}
                      data-training-card={item.id}
                      className="bg-white rounded-2xl border border-[#c4c6cf]/60 min-w-0 p-4 shadow-studio flex flex-col justify-between gap-4 hover:border-brand-primary transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <TrainingModuleIcon moduleId={item.id} />
                          <h4 className="min-w-0 break-words text-base font-bold text-brand-primary">{localized.label}</h4>
                        </div>
                        <p className="break-words text-sm text-[#43474e] leading-relaxed">{localized.description}</p>
                        <span className="training-card-record tabular-nums">
                          {modSessions.length > 0
                            ? t.dashboard.sessionsBest(
                                modSessions.length,
                                pb ? formatSessionMetric(pb, locale) : 'N/A',
                              )
                            : t.dashboard.noRecordYet}
                        </span>
                      </div>
                      <button
                        type="button"
                        id={`launch-${item.id}`}
                        aria-label={`${localized.label} — ${t.dashboard.launchCardBtn}`}
                        onClick={(e) => onLaunchModule(item.id, e.currentTarget.id)}
                        className="btn-tactile w-full min-h-12 px-4 rounded-xl bg-[#f2f4f7] hover:bg-[#e6e8eb] text-brand-primary text-sm font-semibold flex items-center justify-between gap-2 text-start"
                      >
                        <span className="min-w-0 break-words">{t.dashboard.launchCardBtn}</span>
                        <span aria-hidden="true" className="shrink-0">→</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>


      {loadState === 'ready' && (
      <section id="training-progress" tabIndex={-1} aria-label={t.pilot.reviewProgress} className="space-y-5 scroll-mt-28">




      {/* Asymmetric Upper Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#c4c6cf]/60 p-5 sm:p-6 shadow-studio flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-brand-primary">
                {t.dashboard.chartTitle}
              </h2>
              <p className="text-xs text-[#74777f]">
                {t.dashboard.chartSubtitle}
              </p>
            </div>
            <select
              aria-label={t.dashboard.chartSelectAria}
              value={selectedModule}
              onChange={(e) => onSelectModule(e.target.value as ModuleId)}
              className="min-h-12 px-3.5 rounded-xl border border-[#c4c6cf] bg-[#f7f9fc] text-sm font-semibold text-[#191c1e]"
            >
              {MODULE_NAV_ITEMS.map((item) => (
                <option key={item.id} value={item.id}>
                  {t.nav.modules[item.id].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#43474e]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-[#022448] inline-block" /> {t.dashboard.tracks.keyboard}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-[#43655a] inline-block" /> {t.dashboard.tracks.touch}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dotted border-[#64748B] inline-block" /> {t.dashboard.tracks.mouse}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#fdba74] border border-[#2c1600] inline-block" /> {t.dashboard.tracks.mixed}
            </span>
          </div>

          {chartData ? (
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                className="w-full h-auto block"
                role="img"
                aria-label={t.dashboard.chartSvgAria}
              >
                {chartData.ticks.map((tick) => (
                  <g key={tick.y}>
                    <line
                      x1={PAD_L}
                      y1={tick.y}
                      x2={CHART_W - PAD_R}
                      y2={tick.y}
                      stroke="#E6E8EB"
                      strokeWidth={1}
                      strokeDasharray="4 4"
                    />
                    <text
                      x={PAD_L - 8}
                      y={tick.y + 4}
                      textAnchor="end"
                      fontSize={11}
                      fill="#74777F"
                    >
                      {tick.val.toFixed(0)}{percentageChart ? '%' : ''}
                    </text>
                  </g>
                ))}

                <line
                  x1={PAD_L}
                  y1={PAD_T}
                  x2={PAD_L}
                  y2={CHART_H - PAD_B}
                  stroke="#C4C6CF"
                  strokeWidth={1.5}
                />
                <line
                  x1={PAD_L}
                  y1={CHART_H - PAD_B}
                  x2={CHART_W - PAD_R}
                  y2={CHART_H - PAD_B}
                  stroke="#C4C6CF"
                  strokeWidth={1.5}
                />

                {(['keyboard', 'touch', 'mouse'] as const).map((track) => {
                  const pts = chartData.byTrack[track];
                  if (pts.length === 0) return null;
                  const spec = TRACK_STYLES[track];
                  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                  return (
                    <g key={track}>
                      {pts.length > 1 && (
                        <path
                          d={d}
                          fill="none"
                          stroke={spec.stroke}
                          strokeWidth={2.5}
                          strokeDasharray={spec.dash}
                        />
                      )}
                      {pts.map((p) => (
                        <circle
                          key={p.s.sessionId}
                          cx={p.x}
                          cy={p.y}
                          r={4.5}
                          fill="#FFFFFF"
                          stroke={spec.stroke}
                          strokeWidth={2.5}
                        />
                      ))}
                    </g>
                  );
                })}

                {chartData.byTrack.mixed.map((p) => (
                  <circle
                    key={p.s.sessionId}
                    cx={p.x}
                    cy={p.y}
                    r={5}
                    fill="#FDBA74"
                    stroke="#2C1600"
                    strokeWidth={1.5}
                  />
                ))}
              </svg>
            </div>
          ) : (
            <div className="py-14 rounded-xl bg-[#f7f9fc] border border-dashed border-[#c4c6cf] text-center text-sm text-[#74777f]">
              {t.dashboard.emptyChart(t.nav.modules[selectedModule].label)}
            </div>
          )}
        </div>

        {/* Right 4-Col Stacked KPI Column */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="bg-white rounded-2xl border border-[#c4c6cf]/60 p-5 shadow-studio">
            <div className="text-xs font-semibold text-[#74777f]">{t.dashboard.totalSessionsLabel}</div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="text-3xl font-extrabold text-brand-primary tabular-nums">
                {sessions.length}
              </span>
              <span className="text-xs font-medium text-[#43655a] bg-[#c5ebdd]/70 px-2 py-0.5 rounded-full">
                {t.dashboard.savedLocallyBadge}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#c4c6cf]/60 p-5 shadow-studio flex-1">
            <div className="text-xs font-semibold text-[#74777f]">
              {t.dashboard.tmtCostTitle}
            </div>
            {switchingCost ? (
              <div className="mt-1.5 space-y-1">
                <div className="text-3xl font-extrabold text-brand-primary tabular-nums">
                  {(switchingCost.deltaMs / 1000).toFixed(2)} s
                </div>
                <p className="text-xs text-[#43474e]">
                  {t.dashboard.tmtCostSub(Math.round(switchingCost.deltaMs), switchingCost.inputProfile)}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#74777f] leading-relaxed">
                {t.dashboard.tmtCostEmpty}
              </p>
            )}
          </div>


        </div>
      </div>

      {/* Recent Sessions Table */}
      <div className="bg-white rounded-2xl border border-[#c4c6cf]/60 p-5 sm:p-6 shadow-studio space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-brand-primary">{t.dashboard.recentTitle}</h2>
            <span className="text-xs text-[#74777f]">{t.dashboard.recentSubtitle}</span>
          </div>

          <select
            ref={historyFilterRef}
            aria-label={t.dashboard.filterAria}
            value={historyFilter}
            onChange={(e) => onFilterHistory(e.target.value as 'all' | ModuleId)}
            className="min-h-12 px-3 rounded-xl border border-[#c4c6cf] bg-[#f7f9fc] text-xs sm:text-sm font-semibold text-[#191c1e]"
          >
            <option value="all">{t.dashboard.filterAll}</option>
            {MODULE_NAV_ITEMS.map((m) => (
              <option key={m.id} value={m.id}>
                {t.nav.modules[m.id].label}
              </option>
            ))}
          </select>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="space-y-2">
            <p role="status" className="text-sm text-[#43474e] py-2">
              {sessions.length === 0 ? t.pilot.empty : t.dashboard.noMatchingHistory}
            </p>
            {sessions.length > 0 && historyFilter !== 'all' && (
              <button type="button" className="btn-tactile min-h-12 px-3 rounded-xl text-brand-primary underline"
                onClick={() => {
                  historyFilterRef.current?.focus();
                  onFilterHistory('all');
                }}>
                {t.pilot.resetFilter}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#c4c6cf]/60 text-[#74777f]">
                  <th className="py-2.5 pr-3 font-semibold">{t.dashboard.table.dateTime}</th>
                  <th className="py-2.5 pr-4 font-semibold">{t.dashboard.table.moduleVariant}</th>
                  <th className="py-2.5 pr-4 font-semibold">{t.dashboard.table.primaryMetric}</th>
                  <th className="py-2.5 pr-4 font-semibold">{t.dashboard.table.accuracy}</th>
                  <th className="py-2.5 pr-4 font-semibold">{t.dashboard.table.inputDevice}</th>
                  <th className="py-2.5 pr-3 font-semibold">{t.dashboard.table.qualityFlags}</th>
                  <th className="py-2.5 text-right font-semibold">{t.dashboard.table.action}</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((s) => (
                  <tr key={s.sessionId} className="border-b border-[#eceef1] last:border-b-0">
                    <td className="py-3 pr-3 text-[#43474e] tabular-nums whitespace-nowrap">
                      {formatSessionDateTime(s.startedAt)}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-[#191c1e]">
                      {s.moduleId} <span className="text-[#74777f] font-normal">({s.variant})</span>
                    </td>
                    <td className="py-3 pr-4 font-bold text-brand-primary tabular-nums">
                      {formatSessionMetric(s, locale)}
                    </td>
                    <td className="py-3 pr-4 text-[#43474e] tabular-nums">
                      {s.accuracy === null
                        ? t.common.naNoQuiz
                        : `${(s.accuracy * 100).toFixed(1)}%`}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#f2f4f7] text-[#43474e] text-xs font-medium">
                        {s.inputProfile}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {s.qualityFlags.hadFrameDrop && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ffdcbd] text-[#2c1600] text-xs font-medium">
                            {t.dashboard.flags.frameDrop}
                          </span>
                        )}
                        {s.qualityFlags.hadVisibilityHidden && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ffdcbd] text-[#2c1600] text-xs font-medium">
                            {t.dashboard.flags.visibilityHidden}
                          </span>
                        )}
                        {s.qualityFlags.hadAudioFallback && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ffdcbd] text-[#2c1600] text-xs font-medium">
                            {t.dashboard.flags.audioFallback}
                          </span>
                        )}
                        {!s.qualityFlags.hadFrameDrop &&
                          !s.qualityFlags.hadVisibilityHidden &&
                          !s.qualityFlags.hadAudioFallback && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#c5ebdd] text-[#002019] text-xs font-semibold">
                              {t.dashboard.flags.valid}
                            </span>
                          )}
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          void handleDeleteSession(s.id);
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#ba1a1a] hover:bg-[#ffdad6]/50"
                      >
                        {t.common.delete}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </section>
      )}
      <details className="rounded-2xl border border-[#c4c6cf]/60 bg-white p-4 sm:p-5">
        <summary className="min-h-12 cursor-pointer rounded-lg py-3 font-semibold text-brand-primary">{t.pilot.manageData}</summary>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void handleExportJson();
            }}
            className="btn-tactile min-h-12 px-4 rounded-xl bg-white hover:bg-[#f2f4f7] border border-[#c4c6cf] text-[#191c1e] text-xs sm:text-sm font-semibold"
          >
            {t.dashboard.exportJson}
          </button>
          <label className="btn-tactile min-h-12 px-4 rounded-xl bg-white hover:bg-[#f2f4f7] border border-[#c4c6cf] text-[#191c1e] text-xs sm:text-sm font-semibold inline-flex items-center cursor-pointer">
            {t.dashboard.importJson}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                void handleImportJson(e);
              }}
              className="sr-only"
            />
          </label>
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-tactile min-h-12 px-4 rounded-xl bg-brand-navy text-white text-xs sm:text-sm font-semibold hover:opacity-95"
          >
            {t.dashboard.exportCsv}
          </button>
        </div>
        {backupMessage && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-medium border ${
              backupMessage.type === 'ok'
                ? 'bg-[#c5ebdd]/60 border-[#43655a]/30 text-[#002019]'
                : 'bg-[#ffdad6] border-[#ba1a1a]/30 text-[#93000a]'
            }`}
          >
            {backupMessage.text}
          </div>
        )}
      </details>
    </div>
  );
};
