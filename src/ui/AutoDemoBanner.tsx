/**
 * 程式名稱：AutoDemoBanner.tsx
 * 生成日期：2026-12-05
 * 生成時間：21:15
 * 程式用途：提供全九大認知訓練模組統一的「自動操作展示」即時旁白與重播／停止控制列
 */

import React from 'react';
import { useI18n } from '../i18n/context';

export interface AutoDemoBannerProps {
  readonly visible: boolean;
  readonly isFinished: boolean;
  readonly caption: string;
  readonly stepLabel?: string;
  readonly onReplay: () => void;
  readonly onStop: () => void;
}

export const AutoDemoBanner: React.FC<AutoDemoBannerProps> = ({
  visible,
  isFinished,
  caption,
  stepLabel,
  onReplay,
  onStop,
}) => {
  const { t } = useI18n();
  if (!visible) return null;

  return (
    <div
      data-testid="auto-demo-banner"
      className="rounded-2xl border border-[#43655a]/40 bg-[#eef7f4] p-3 sm:p-4 grid gap-3 shadow-xs"
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#c5ebdd]/80 text-[#002019] text-xs font-bold shrink-0">
          {isFinished ? (
            <span aria-hidden="true">✓</span>
          ) : (
            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#43655a] demo-pulse-dot" />
          )}
          <span>{isFinished ? t.common.demoDoneBadge : t.common.demoPlayingBadge}</span>
        </span>

        {stepLabel && (
          <span className="px-2 py-0.5 rounded-md bg-white/80 border border-[#c4c6cf]/70 text-xs font-bold text-[#191c1e] tabular-nums shrink-0">
            {stepLabel}
          </span>
        )}

      </div>

      <p data-testid="auto-demo-caption" role="status" className="text-sm sm:text-base font-semibold text-[#191c1e] leading-relaxed break-words">
        {caption}
      </p>
      <p data-testid="auto-demo-instructions" className="text-sm leading-relaxed text-[#43474e]">
        {isFinished ? t.common.demoFinishedHint : t.common.demoWatchHint}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="btn-demo-replay"
          onClick={onReplay}
          className="btn-tactile min-h-10 px-3.5 rounded-xl bg-white hover:bg-[#f2f4f7] border border-[#c4c6cf] text-xs font-semibold text-[#191c1e]"
        >
          {t.common.replayDemo}
        </button>
        <button
          type="button"
          data-testid="btn-demo-stop"
          onClick={onStop}
          className="btn-tactile min-h-10 px-3.5 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:opacity-95"
        >
          {t.common.stopDemo}
        </button>
      </div>
    </div>
  );
};
