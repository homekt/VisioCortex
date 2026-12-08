/**
 * 程式名稱：Layout.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:58
 * 程式用途：實作左側精準導覽欄、深色模式與字型大小切換控制、離線就緒徽章及 SW 安全更新
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { LETTER_SET } from '../core/audio';
import {
  applyFontScale,
  applyThemeMode,
  readInitialFontScale,
  readInitialThemeMode,
  type Locale,
  type ThemeMode,
  type UiFontScale,
} from '../core/preferences';
import type { ModuleId, SessionPhase } from '../core/types';
import { useI18n } from '../i18n/context';
import { practiceLabels } from '../modules/cognitive-practice/copy';
import { db } from '../storage/db';
import { LegalNoticeModal } from './LegalNoticeModal';

export type ActiveRoute = 'dashboard' | ModuleId;

export interface ModuleNavItem {
  readonly id: ModuleId;
  readonly label: string;
  readonly shortTag: string;
  readonly description: string;
  readonly category: 'spatial' | 'speed' | 'memory';
}

export const MODULE_NAV_ITEMS: readonly ModuleNavItem[] = [
  {
    id: 'schulte',
    label: '1. 舒爾特方格',
    shortTag: '5×5',
    description: '依序搜尋數字，練習視覺定位與掃描。',
    category: 'spatial',
  },
  {
    id: 'mot',
    label: '2. 多目標追蹤',
    shortTag: 'MOT',
    description: '強化動態視覺追蹤與平行分配性注意力資源。',
    category: 'spatial',
  },
  {
    id: 'tmt',
    label: '3. 連線測驗 A/B',
    shortTag: 'TMT',
    description: '評估視覺搜尋速度與認知規則轉換成本 (ΔT)。',
    category: 'spatial',
  },
  {
    id: 'stroop',
    label: '4. 史楚普測驗',
    shortTag: 'Stroop',
    description: '訓練字義與墨色衝突下的前額葉抑制控制能力。',
    category: 'speed',
  },
  {
    id: 'flanker',
    label: '5. 側翼任務',
    shortTag: 'Flanker',
    description: '過濾周邊干擾箭頭刺激，提升選擇性注意精準度。',
    category: 'speed',
  },
  {
    id: 'sdmt',
    label: '6. 符號數字模態',
    shortTag: 'SDMT',
    description: '測量視覺掃描、聯想配對與訊息處理極限速度。',
    category: 'speed',
  },
  { id: 'go-no-go', label: practiceLabels['zh-TW']['go-no-go'][0], shortTag: 'Go / No-Go',
    description: practiceLabels['zh-TW']['go-no-go'][1], category: 'speed' },
  { id: 'task-switch', label: practiceLabels['zh-TW']['task-switch'][0], shortTag: 'Switch',
    description: practiceLabels['zh-TW']['task-switch'][1], category: 'speed' },
  {
    id: 'dual-n-back',
    label: '9. 雙重 N-Back',
    shortTag: '2-Back',
    description: '同步更新視覺空間與聽覺語音序列，擴展工作記憶。',
    category: 'memory',
  },
  {
    id: 'corsi',
    label: '10. 科西積木',
    shortTag: 'Corsi',
    description: '評估順向與逆向空間位置廣度與序列編碼能力。',
    category: 'memory',
  },
  {
    id: 'rsvp',
    label: '11. RSVP 閱讀',
    shortTag: 'WPM',
    description: '比較逐詞呈現和全文閱讀的理解表現。',
    category: 'memory',
  },
  { id: 'change-detection', label: practiceLabels['zh-TW']['change-detection'][0], shortTag: 'VCD',
    description: practiceLabels['zh-TW']['change-detection'][1], category: 'memory' },
];

const FONT_SCALE_OPTIONS: readonly { id: UiFontScale; label: string }[] = [
  { id: 'normal', label: '標準' },
  { id: 'large', label: '放大' },
  { id: 'xlarge', label: '特大' },
];

const LOCALE_OPTIONS: readonly { id: Locale; label: string }[] = [
  { id: 'zh-TW', label: '繁中' },
  { id: 'en', label: 'EN' },
  { id: 'ja', label: '日本語' },
  { id: 'es', label: 'ES' },
];

export interface LayoutProps {
  readonly activeRoute: ActiveRoute;
  readonly onSelectRoute: (route: ActiveRoute) => void;
  readonly sessionPhase: SessionPhase;
  readonly children: React.ReactNode;
}

async function verifyPrecacheReady(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  if (typeof caches === 'undefined') {
    return false;
  }
  try {
    await navigator.serviceWorker.ready;
    const base = import.meta.env.BASE_URL;
    const checks = await Promise.all(
      LETTER_SET.map((letter) =>
        caches.match(`${base}audio/letters/${letter}.wav`, { ignoreSearch: true }),
      ),
    );
    return checks.every((res) => res !== undefined);
  } catch {
    return false;
  }
}

export const Layout: React.FC<LayoutProps> = ({
  activeRoute,
  onSelectRoute,
  sessionPhase,
  children,
}) => {
  const { locale, setLocale, t } = useI18n();
  const [offlineReady, setOfflineReady] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState(false);
  const [manualDistractionFree, setManualDistractionFree] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 64rem)');
    const closeDrawer = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileMenuOpen(false);
    };
    wide.addEventListener('change', closeDrawer);
    return () => wide.removeEventListener('change', closeDrawer);
  }, []);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const legalNoticeTrigger = useRef<HTMLButtonElement>(null);
  const closeLegalNotice = useCallback(() => {
    setLegalModalOpen(false);
    legalNoticeTrigger.current?.focus();
  }, []);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => readInitialThemeMode());
  const [fontScale, setFontScale] = useState<UiFontScale>(() => readInitialFontScale());

  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const phaseRef = useRef<SessionPhase>(sessionPhase);
  phaseRef.current = sessionPhase;

  const isRunningDistractionFree =
    sessionPhase === 'COUNTDOWN' || sessionPhase === 'RUNNING' || sessionPhase === 'PAUSED';
  const hideChrome = isRunningDistractionFree || manualDistractionFree;

  useEffect(() => {
    applyThemeMode(themeMode);
  }, [themeMode]);

  useEffect(() => {
    applyFontScale(fontScale);
  }, [fontScale]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [savedTheme, savedScale] = await Promise.all([
          db.settings.get('themeMode'),
          db.settings.get('uiFontScale'),
        ]);
        if (!active) return;
        if (savedTheme?.value === 'dark' || savedTheme?.value === 'light') {
          setThemeMode(savedTheme.value);
        }
        if (
          savedScale?.value === 'normal' ||
          savedScale?.value === 'large' ||
          savedScale?.value === 'xlarge'
        ) {
          setFontScale(savedScale.value);
        }
      } catch {
        // Safe fallback to localStorage defaults
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let cleanupVisibility: (() => void) | null = null;

    const checkCache = async (): Promise<void> => {
      const ready = await verifyPrecacheReady();
      if (active && ready) {
        setOfflineReady(true);
      }
    };

    try {
      const updateSW = registerSW({
        immediate: true,
        onOfflineReady() {
          void checkCache();
        },
        onNeedRefresh() {
          if (phaseRef.current === 'IDLE' || phaseRef.current === 'SUMMARY') {
            void updateSW(true);
          } else {
            setPendingUpdate(true);
          }
        },
        onRegisteredSW(_swUrl, registration) {
          if (registration) {
            void registration.update().catch(() => undefined);
            const onVisChange = (): void => {
              if (document.visibilityState === 'visible') {
                void registration.update().catch(() => undefined);
              }
            };
            document.addEventListener('visibilitychange', onVisChange);
            cleanupVisibility = () => {
              document.removeEventListener('visibilitychange', onVisChange);
            };

            registration.addEventListener('updatefound', () => {
              const installing = registration.installing;
              installing?.addEventListener('statechange', () => {
                if (installing.state === 'installed') {
                  void checkCache();
                }
              });
            });
          }
          void checkCache();
        },
      });
      updateSwRef.current = updateSW;
    } catch {
      // Safe no-op in non-SW test environments
    }

    void checkCache();

    return () => {
      active = false;
      cleanupVisibility?.();
    };
  }, []);

  useEffect(() => {
    if (
      pendingUpdate &&
      (sessionPhase === 'IDLE' || sessionPhase === 'SUMMARY') &&
      updateSwRef.current
    ) {
      setPendingUpdate(false);
      void updateSwRef.current(true);
    }
  }, [pendingUpdate, sessionPhase]);

  const handleToggleTheme = (): void => {
    const next: ThemeMode = themeMode === 'light' ? 'dark' : 'light';
    setThemeMode(next);
    applyThemeMode(next);
    void db.settings.put({ key: 'themeMode', value: next }).catch(() => undefined);
  };

  const handleChangeFontScale = (next: UiFontScale): void => {
    setFontScale(next);
    applyFontScale(next);
    void db.settings.put({ key: 'uiFontScale', value: next }).catch(() => undefined);
  };

  const handleSelect = (route: ActiveRoute): void => {
    setMobileMenuOpen(false);
    onSelectRoute(route);
  };

  const renderNavGroup = (
    title: string,
    category: ModuleNavItem['category'],
  ): React.ReactNode => (
    <div className="space-y-1">
      <div className="px-3 pt-3 pb-1 text-[11px] font-bold tracking-wider text-[#74777f]">
        {title}
      </div>
      {MODULE_NAV_ITEMS.filter((m) => m.category === category).map((item) => {
        const isActive = activeRoute === item.id;
        const localized = t.nav.modules[item.id];
        return (
          <button
            key={item.id}
            type="button"
            data-testid={`nav-${item.id}`}
            onClick={() => handleSelect(item.id)}
            className={`btn-tactile w-full min-h-12 px-3 rounded-xl text-left text-sm flex items-center justify-between gap-2 transition-colors ${
              isActive
                ? 'bg-white text-brand-primary font-bold shadow-xs border-l-4 border-[#022448]'
                : 'text-[#43474e] hover:bg-[#e6e8eb]/70 hover:text-[#191c1e] font-medium'
            }`}
          >
            <span className="truncate">{localized.label}</span>
            <span
              className={`text-[11px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                isActive ? 'bg-[#d5e3ff] text-[#001c3b]' : 'text-[#74777f]'
              }`}
            >
              {localized.shortTag}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div data-app-shell className="min-h-dvh flex bg-studio-canvas text-[#191c1e]">
      {/* Left Precision Navigation Rail (Desktop) + Mobile Drawer */}
      {!hideChrome && (
        <aside
          id="side-nav-rail"
          data-app-chrome
          className={`${
            mobileMenuOpen
              ? 'fixed inset-y-0 left-0 z-50 flex w-[min(18rem,100vw)] shadow-studio-lg'
              : 'hidden'
          } lg:flex lg:sticky lg:top-0 lg:h-dvh lg:w-[clamp(12rem,18vw,17rem)] shrink-0 flex-col justify-between border-r border-[#c4c6cf]/60 bg-studio-low px-3 py-5`}
        >
          <div className="flex flex-col gap-3 overflow-y-auto pr-1">
            <div className="flex items-center justify-between gap-2 px-2 pb-2">
              <button
                type="button"
                onClick={() => handleSelect('dashboard')}
                className="flex items-center gap-3 text-left min-h-12 min-w-0"
              >
                <div className="w-9 h-9 rounded-xl bg-brand-navy flex items-center justify-center shrink-0">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="w-5 h-5">
                    <rect x={3} y={3} width={7} height={7} rx={1.5} stroke="#ffffff" strokeWidth={1.8} />
                    <rect x={14} y={3} width={7} height={7} rx={1.5} stroke="#aacec1" strokeWidth={1.8} />
                    <rect x={3} y={14} width={7} height={7} rx={1.5} stroke="#aacec1" strokeWidth={1.8} />
                    <rect x={14} y={14} width={7} height={7} rx={1.5} fill="#fdba74" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-brand-primary truncate">
                    {t.common.brandTitle}
                  </div>
                  <div className="text-[11px] font-medium text-[#74777f]">
                    {t.common.brandSubtitle}
                  </div>
                </div>
              </button>

              {mobileMenuOpen && (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={t.nav.closeMenu}
                  className="lg:hidden min-h-12 min-w-12 rounded-xl bg-white border border-[#c4c6cf] text-sm font-semibold text-[#43474e]"
                >
                  ✕
                </button>
              )}
            </div>

            <nav aria-label={t.nav.navAriaLabel} className="space-y-1">
              <button
                type="button"
                onClick={() => handleSelect('dashboard')}
                className={`btn-tactile w-full min-h-12 px-3 rounded-xl text-left text-sm flex items-center gap-2.5 ${
                  activeRoute === 'dashboard'
                    ? 'bg-white text-brand-primary font-bold shadow-xs border-l-4 border-[#022448]'
                    : 'text-[#43474e] hover:bg-[#e6e8eb]/70 font-semibold'
                }`}
              >
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 shrink-0">
                  <path d="M3 3h6v6H3V3zm8 0h6v6h-6V3zM3 11h6v6H3v-6zm8 0h6v6h-6v-6z" />
                </svg>
                <span>{t.nav.dashboard}</span>
              </button>

              {renderNavGroup(t.nav.categories.spatial, 'spatial')}
              {renderNavGroup(t.nav.categories.speed, 'speed')}
              {renderNavGroup(t.nav.categories.memory, 'memory')}
            </nav>
          </div>

          <div className="pt-3 mt-3 border-t border-[#c4c6cf]/60 space-y-2.5 px-1">
            <div className="px-1 flex items-center justify-between text-[11px] font-medium text-[#74777f]">
              <span>{t.nav.footerLocalDb}</span>
              <span className="text-[#43655a] font-semibold">{t.nav.footerOffline}</span>
            </div>
          </div>
        </aside>
      )}

      {mobileMenuOpen && !hideChrome && (
        <div
          aria-hidden="true"
          data-app-chrome
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden"
        />
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {!hideChrome && (
          <header data-app-chrome data-testid="app-top-menu" className="lg:sticky top-0 z-30 bg-[#f7f9fc]/90 backdrop-blur-sm border-b border-[#c4c6cf]/50 px-[clamp(0.75rem,2.2vw,2rem)] py-2">
            <div className="app-toolbar max-w-[100rem] mx-auto">
              <div className="flex items-center gap-2 lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label={t.nav.openMenu}
                  className="lg:hidden min-h-12 min-w-12 px-3 rounded-xl bg-white border border-[#c4c6cf] text-sm font-semibold text-[#191c1e]"
                >
                  {t.nav.openMenu}
                </button>
                <span className="lg:hidden text-sm font-bold text-brand-primary">
                  {t.common.brandShort}
                </span>
              </div>

              <div data-testid="ui-preferences" className="preference-bar">
                {/* Language Switcher */}
                <div
                  role="group"
                  aria-label={t.nav.langGroupAria}
                  className="preference-group"
                >
                  <span className="text-xs font-semibold text-[#43474e]">{t.nav.langLabel}</span>
                  {LOCALE_OPTIONS.map((opt) => {
                    const active = locale === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`lang-${opt.id}`}
                        aria-pressed={active}
                        onClick={() => setLocale(opt.id)}
                        className={`min-h-10 px-2 sm:px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-brand-primary text-white'
                            : 'text-[#43474e] hover:bg-[#f2f4f7]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
  
                {/* Font Size Selector for Menus & Explanations */}
                <div
                  role="group"
                  aria-label={t.nav.fontGroupAria}
                  className="preference-group"
                >
                  <span className="text-xs font-semibold text-[#43474e]">
                    {t.nav.fontLabel}
                  </span>
                  {FONT_SCALE_OPTIONS.map((opt) => {
                    const active = fontScale === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`font-scale-${opt.id}`}
                        aria-pressed={active}
                        onClick={() => handleChangeFontScale(opt.id)}
                        className={`min-h-10 px-2 sm:px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-brand-primary text-white'
                            : 'text-[#43474e] hover:bg-[#f2f4f7]'
                        }`}
                      >
                        {t.nav.fontScales[opt.id]}
                      </button>
                    );
                  })}
                </div>
  
                {/* Dark Mode Toggle */}
                <button
                  type="button"
                  data-testid="btn-theme-toggle"
                  aria-label={themeMode === 'dark' ? t.nav.themeLight : t.nav.themeDark}
                  aria-pressed={themeMode === 'dark'}
                  onClick={handleToggleTheme}
                  className="btn-tactile min-h-10 px-3 rounded-xl bg-white hover:bg-[#f2f4f7] border border-[#c4c6cf]/80 text-xs font-semibold text-[#43474e] inline-flex items-center gap-1.5"
                >
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 shrink-0">
                    {themeMode === 'dark' ? (
                      <path
                        fillRule="evenodd"
                        d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4.22 2.22a1 1 0 011.415 0l.708.707a1 1 0 01-1.414 1.415l-.708-.708a1 1 0 010-1.414zM17 9a1 1 0 100 2h1a1 1 0 100-2h-1zM4.343 4.343a1 1 0 011.414 0l.707.707A1 1 0 015.05 6.464l-.707-.707a1 1 0 010-1.414zM2 10a1 1 0 011-1h1a1 1 0 110 2H3a1 1 0 01-1-1zm8 4a4 4 0 100-8 4 4 0 000 8z"
                        clipRule="evenodd"
                      />
                    ) : (
                      <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                    )}
                  </svg>
                  <span>{themeMode === 'dark' ? t.nav.themeLight : t.nav.themeDark}</span>
                </button>
              </div>
              <div data-testid="toolbar-utilities" className="toolbar-utilities">
                <button
                  type="button"
                  data-testid="btn-about-notice"
                  ref={legalNoticeTrigger}
                  onClick={() => setLegalModalOpen(true)}
                  className="btn-tactile min-h-10 px-3 rounded-xl bg-white hover:bg-[#f2f4f7] border border-[#c4c6cf]/80 text-xs font-semibold text-[#43474e]"
                >
                  {t.nav.aboutNoticeBtn}
                </button>

                <span
                  data-testid="offline-badge"
                  data-offline-ready={offlineReady ? 'true' : 'false'}
                  className={
                    offlineReady
                      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#c5ebdd] text-[#002019]'
                      : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#ffdcbd] text-[#2c1600]'
                  }
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      offlineReady ? 'bg-[#43655a]' : 'bg-[#d59754]'
                    }`}
                  />
                  {offlineReady ? t.nav.offlineReady : t.nav.offlineSyncing}
                </span>

                <button
                  type="button"
                  onClick={() => setManualDistractionFree(true)}
                  className="btn-tactile min-h-10 px-3 rounded-xl bg-white hover:bg-[#f2f4f7] border border-[#c4c6cf]/80 text-xs font-semibold text-[#43474e]"
                >
                  {t.nav.focusMode}
                </button>
              </div>
            </div>
          </header>
        )}

        {hideChrome && !isRunningDistractionFree && (
          <div data-app-chrome className="fixed top-3 right-3 z-40">
            <button
              type="button"
              onClick={() => setManualDistractionFree(false)}
              className="btn-tactile min-h-12 px-4 rounded-xl bg-brand-navy text-white text-xs font-semibold shadow-studio-lg"
            >
              {t.nav.showSidebar}
            </button>
          </div>
        )}

        {pendingUpdate && (
          <div
            role="status"
            className="bg-[#ffdcbd] border-b border-[#fcb973] text-[#2c1600] px-4 py-2 text-xs sm:text-sm text-center font-medium"
          >
            {t.nav.updatePendingBanner}
          </div>
        )}

        <main className="flex-1 min-w-0 p-[clamp(0.75rem,2.2vw,2rem)]">
          <div className="max-w-[100rem] mx-auto">{children}</div>
        </main>
      </div>

      <LegalNoticeModal open={legalModalOpen} onClose={closeLegalNotice} />
    </div>
  );
};
