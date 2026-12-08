/**
 * 程式名稱：ModuleInfoAndHistory.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:46
 * 程式用途：於各訓練模組下方顯示科學原理、訓練方法說明以及該模組本機歷史成績紀錄表
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { ModuleId, SessionPhase, SessionRecord } from '../core/types';
import {
  computePersonalBest,
  formatSessionDateTime,
  formatSessionMetric,
  getModuleGuide,
} from '../data/moduleGuides';
import { getTrainingResearch, researchHeadings, trainingSources } from '../data/trainingResearch';
import { useI18n } from '../i18n/context';
import { readingLabels } from '../modules/rsvp/copy';
import { db } from '../storage/db';

export interface ModuleInfoAndHistoryProps {
  readonly moduleId: ModuleId;
  readonly phase: SessionPhase;
  readonly refreshTrigger: number;
  readonly onHistoryChanged?: () => void;
}

export const ModuleInfoAndHistory: React.FC<ModuleInfoAndHistoryProps> = ({
  moduleId,
  phase,
  refreshTrigger,
  onHistoryChanged,
}) => {
  const { locale, t } = useI18n();
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [guideOpen, setGuideOpen] = useState(true);

  const guide = getModuleGuide(moduleId, locale);
  const source = trainingSources[moduleId];
  const research = getTrainingResearch(moduleId, locale);

  const loadModuleSessions = useCallback(async () => {
    const rows = await db.sessions.where('moduleId').equals(moduleId).toArray();
    rows.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
    setSessions(rows);
  }, [moduleId]);

  useEffect(() => {
    void loadModuleSessions();
  }, [loadModuleSessions, refreshTrigger]);

  useEffect(() => {
    if (phase === 'SUMMARY') {
      setGuideOpen(false);
    } else if (phase === 'IDLE') {
      setGuideOpen(true);
    }
  }, [phase]);

  const personalBest = useMemo(
    () => computePersonalBest(moduleId, sessions),
    [moduleId, sessions],
  );
  const latestSession = sessions[0] ?? null;

  if (phase === 'RUNNING' || phase === 'PAUSED' || phase === 'COUNTDOWN') {
    return null;
  }

  const handleDeleteRecord = async (id: number | undefined): Promise<void> => {
    if (id === undefined) return;
    await db.sessions.delete(id);
    await loadModuleSessions();
    onHistoryChanged?.();
  };

  return (
    <div className="space-y-5">
      {/* Card A: Scientific Principle & Training Methods */}
      <div
        data-testid="module-guide-card"
        className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-5 sm:p-6 shadow-studio space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded-full bg-[#d5e3ff] text-[#001c3b] text-xs font-semibold">
              {guide.domain}
            </span>
            <h2 className="text-base sm:text-lg font-bold text-brand-primary">
              {t.moduleInfo.sciPrincipleTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            className="btn-tactile min-h-12 px-4 rounded-xl bg-[#f2f4f7] hover:bg-[#e6e8eb] text-[#43474e] text-xs font-semibold"
          >
            {guideOpen ? t.moduleInfo.collapseGuide : t.moduleInfo.expandGuide}
          </button>
        </div>

        {guideOpen && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
            <div className="lg:col-span-5 bg-[#f7f9fc] rounded-xl border border-[#c4c6cf]/60 p-4 space-y-2">
              <h3 className="text-xs font-bold tracking-wide text-brand-primary uppercase">
                {t.moduleInfo.principleHeading}
              </h3>
              <p className="text-xs sm:text-sm text-[#43474e] leading-relaxed">
                {guide.principle}
              </p>
              {research?.map((paragraph, index) => (
                <div key={index} className="pt-2 border-t border-[#c4c6cf]/50">
                  <h4 className="text-xs font-bold text-brand-primary">{researchHeadings[locale][index]}</h4>
                  <p className="text-xs sm:text-sm text-[#43474e] leading-relaxed mt-1">{paragraph}</p>
                </div>
              ))}
              <div className="pt-2 border-t border-[#c4c6cf]/50">
                <h4 className="text-xs font-bold text-[#43655a]">{t.moduleInfo.metricHeading}</h4>
                <p className="text-xs text-[#43474e] leading-relaxed mt-1">
                  {guide.metricExplanation}
                </p>
              </div>
              {source && <a href={source[1]} target="_blank" rel="noreferrer"
                className="inline-block text-xs text-brand-primary underline">{source[0]}</a>}
            </div>

            <div className="lg:col-span-7 bg-[#f7f9fc] rounded-xl border border-[#c4c6cf]/60 p-4 space-y-2.5">
              <h3 className="text-xs font-bold tracking-wide text-brand-primary uppercase">
                {t.moduleInfo.stepsHeading}
              </h3>
              <ol className="space-y-2">
                {guide.methods.map((step, idx) => (
                  <li key={step} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#191c1e]">
                    <span className="w-6 h-6 rounded-full bg-brand-primary text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed text-[#43474e]">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* Card B: Per-Module Recorded Score History */}
      <div
        data-testid="module-history-card"
        className="bg-white rounded-2xl border border-[#c4c6cf]/70 p-5 sm:p-6 shadow-studio space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-brand-primary">
              {t.moduleInfo.historyTitle}
            </h2>
            <p className="text-xs text-[#74777f]">
              {t.moduleInfo.historySubtitle}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#f2f4f7] text-xs font-semibold text-[#43474e] tabular-nums">
            {t.moduleInfo.totalRecords(sessions.length)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-[#f7f9fc] rounded-xl border border-[#c4c6cf]/60 p-3.5">
            <div className="text-xs font-medium text-[#74777f]">{t.moduleInfo.recordedSessions}</div>
            <div className="text-xl font-bold text-brand-primary tabular-nums mt-0.5">
              {t.moduleInfo.sessionsUnit(sessions.length)}
            </div>
          </div>
          <div className="bg-[#f7f9fc] rounded-xl border border-[#c4c6cf]/60 p-3.5">
            <div className="text-xs font-medium text-[#74777f]">{t.moduleInfo.personalBest}</div>
            <div className="text-xl font-bold text-[#43655a] tabular-nums mt-0.5">
              {personalBest ? formatSessionMetric(personalBest, locale) : t.moduleInfo.noRecord}
            </div>
          </div>
          <div className="bg-[#f7f9fc] rounded-xl border border-[#c4c6cf]/60 p-3.5">
            <div className="text-xs font-medium text-[#74777f]">{t.moduleInfo.latestScore}</div>
            <div className="text-xl font-bold text-[#191c1e] tabular-nums mt-0.5">
              {latestSession ? formatSessionMetric(latestSession, locale) : t.moduleInfo.noRecord}
            </div>
          </div>
        </div>

        {sessions.length === 0 ? (
          <div className="py-8 text-center rounded-xl bg-[#f7f9fc] border border-dashed border-[#c4c6cf] text-xs sm:text-sm text-[#74777f]">
            {t.moduleInfo.emptyHistory}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#c4c6cf]/60 text-[#74777f]">
                  <th className="py-2 pr-3 font-semibold">{t.moduleInfo.table.dateTime}</th>
                  <th className="py-2 pr-3 font-semibold">{t.moduleInfo.table.variant}</th>
                  <th className="py-2 pr-3 font-semibold">{t.moduleInfo.table.metric}</th>
                  <th className="py-2 pr-3 font-semibold">{t.moduleInfo.table.accuracy}</th>
                  <th className="py-2 pr-3 font-semibold">{t.moduleInfo.table.device}</th>
                  <th className="py-2 pr-3 font-semibold">{t.moduleInfo.table.quality}</th>
                  <th className="py-2 text-right font-semibold">{t.moduleInfo.table.action}</th>
                </tr>
              </thead>
              <tbody>
                {sessions.slice(0, 15).map((s) => (
                  <tr key={s.sessionId} className="border-b border-[#eceef1] last:border-b-0">
                    <td className="py-2.5 pr-3 text-[#43474e] tabular-nums whitespace-nowrap">
                      {formatSessionDateTime(s.startedAt)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#191c1e]">
                      {s.variant}
                      {s.moduleId === 'rsvp' && (
                        <div className="mt-0.5 text-xs font-normal text-[#43474e]">
                          {s.metadata.presentation === 'full' ? readingLabels[locale].full : readingLabels[locale].paced}
                          {typeof s.metadata.readingDurationMs === 'number' &&
                            ` · ${(s.metadata.readingDurationMs / 1000).toFixed(1)} s`}
                          {typeof s.metadata.playbackWpm === 'number' && ` · ${s.metadata.playbackWpm} WPM`}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-brand-primary tabular-nums">
                      {formatSessionMetric(s, locale)}
                    </td>
                    <td className="py-2.5 pr-3 text-[#43474e] tabular-nums">
                      {s.accuracy === null ? t.common.naNoQuiz : `${(s.accuracy * 100).toFixed(1)}%`}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="px-2 py-0.5 rounded-full bg-[#f2f4f7] text-[#43474e] text-xs">
                        {s.inputProfile}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      {s.qualityFlags.hadFrameDrop ||
                      s.qualityFlags.hadVisibilityHidden ||
                      s.qualityFlags.hadAudioFallback ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#ffdcbd] text-[#2c1600] text-xs font-medium">
                          {t.moduleInfo.warningShort}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-[#c5ebdd] text-[#002019] text-xs font-semibold">
                          {t.moduleInfo.validShort}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          void handleDeleteRecord(s.id);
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
    </div>
  );
};
